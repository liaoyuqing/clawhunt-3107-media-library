#!/usr/bin/env node
// 用 Chromium 无头模式打开本地预览产物，逐状态截图并校验 PNG 魔数。
// 用法：先 npm run build && npm run preview，再设置 PREVIEW_ORIGIN 指向预览地址执行本脚本。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const origin = process.env.PREVIEW_ORIGIN;
if (!origin) {
  console.error('缺少 PREVIEW_ORIGIN：请把它指向已启动的预览服务地址');
  process.exit(2);
}

const root = process.cwd();
const evidenceDir = join(root, 'docs', 'evidence');
const checksDir = join(root, 'docs', 'checks');
mkdirSync(evidenceDir, { recursive: true });
mkdirSync(checksDir, { recursive: true });

const shots = [];

async function capture(page, fileName, caption, settleMs = 450) {
  // 关掉悬浮提示并等弹层动画结束，避免截到半透明中间态
  await page.mouse.move(4, 4);
  if (settleMs > 0) await page.waitForTimeout(settleMs);
  const filePath = join(evidenceDir, fileName);
  await page.screenshot({ path: filePath, type: 'png' });
  const buffer = readFileSync(filePath);
  const magic = buffer.subarray(0, 4).toString('hex');
  if (magic !== '89504e47') {
    throw new Error(`${fileName} 不是真实 PNG（魔数 ${magic}）`);
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  shots.push({ fileName, width, height, bytes: buffer.length, magic, caption });
  console.log(`CAPTURED ${fileName} ${width}x${height} ${buffer.length}B magic=${magic}`);
}

async function main() {
  const executablePath = process.env.CHROMIUM_EXECUTABLE;
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 1200 }, deviceScaleFactor: 1 });
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(`PAGE_ERROR ${message.text()}`);
  });

  try {
    await page.goto(`${origin}/`, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="media-card-m-1001"]');
    await page.waitForSelector('[data-testid="media-grid"] img');
    await capture(page, '01-media-grid.png', '媒体库网格：缩略图、文件名、尺寸、引用次数与筛选栏');

    await page.click('[data-testid="upload-open"]');
    await page.waitForSelector('[data-testid="upload-dialog"]');
    await page.setInputFiles('[data-testid="file-input"]', {
      name: 'exhibition-hall.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(2 * 1024 * 1024),
    });
    await page.waitForSelector('[data-testid="upload-rows"]');
    await capture(page, '02-upload-alt-blank.png', '上传对话框：已选文件但替代文本为空，上传按钮禁用并显示原因');

    await page.click('[data-testid="preset-1:1"]');
    await page.waitForSelector('[data-testid="crop-box"][data-preset="1:1"]');
    await capture(page, '03-crop-preset.png', '裁剪预设 1:1：裁剪框按比例绘制，参数行同步更新');

    await page.setInputFiles('[data-testid="file-input"]', {
      name: 'oversize-hall.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(6 * 1024 * 1024),
    });
    await page.waitForSelector('[data-testid="rejection-item"]');
    await capture(page, '04-size-limit.png', '选择 6MB 图片：立即提示超过 5 MB 上限且未进入上传队列');

    await page.click('[data-testid="upload-close"]');
    await page.waitForSelector('[data-testid="btn-delete-m-1001"]');
    await page.click('[data-testid="btn-delete-m-1001"]');
    await page.waitForSelector('[data-testid="reference-item"]');
    await capture(page, '05-delete-blocked.png', '删除被引用媒体：弹窗列出三个引用页面名称，删除按钮禁用');

    // 重新加载，保证上传进度截图只有一条干净的记录
    await page.goto(`${origin}/`, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="media-card-m-1001"]');
    await page.click('[data-testid="upload-open"]');
    await page.waitForSelector('[data-testid="upload-dialog"]');
    await page.fill('[data-testid="alt-input"] input', '展会大厅实拍');
    await page.setInputFiles('[data-testid="file-input"]', {
      name: 'hall-3mb.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(3 * 1024 * 1024),
    });
    await page.waitForSelector('[data-testid="upload-rows"]');
    await page.click('[data-testid="start-upload"]');
    await page.waitForFunction(
      () => {
        const node = document.querySelector('[data-testid^="progress-percent-"]');
        return Boolean(node) && node.textContent !== '0%';
      },
      null,
      { timeout: 15000 },
    );
    const percent = await page.locator('[data-testid^="progress-percent-"]').first().textContent();
    const chunks = await page.locator('[data-testid^="progress-chunks-"]').first().textContent();
    await capture(page, '06-upload-progress.png', `上传中：进度 ${percent}（${chunks}），进度条与百分比同步`, 0);
    await page.waitForSelector('[data-testid="media-card-m-2001"]', { timeout: 20000 });
    const totalText = await page.locator('[data-testid="media-count"]').textContent();
    await capture(page, '07-upload-done.png', `上传完成：进度 100%，新记录已回写列表（${totalText}）`);
  } finally {
    await browser.close();
  }

  const lines = [
    '# 截图清单：Chromium 无头 1280x1200，直接截自 vite build 产物预览页',
    '# 字段：文件|宽度|高度|字节|PNG 魔数|画面状态',
    ...shots.map((shot) => `${shot.fileName}|${shot.width}|${shot.height}|${shot.bytes}|${shot.magic}|${shot.caption}`),
  ];
  writeFileSync(join(checksDir, 'screenshots.log'), `${lines.join('\n')}\n`, 'utf8');
  console.log(`TOTAL ${shots.length}`);
}

main().catch((error) => {
  console.error(`FAILED ${error.message}`);
  process.exit(1);
});
