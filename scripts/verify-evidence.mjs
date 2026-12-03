#!/usr/bin/env node
// 证据自检：五列格式、期望值与实测值相等、证据文件存在、PNG 魔数正确、关键数字与原始日志一致。
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const checksDir = join(root, 'docs', 'checks');
const acLogPath = join(checksDir, 'ac-states.log');
const errors = [];
const rows = [];

function readLog(relativePath) {
  const full = join(root, relativePath);
  if (!existsSync(full)) {
    errors.push('缺少证据文件: ' + relativePath);
    return '';
  }
  return readFileSync(full, 'utf8');
}

function pngSize(relativePath) {
  const buffer = readFileSync(join(root, relativePath));
  const magic = buffer.subarray(0, 4).toString('hex');
  if (magic !== '89504e47') {
    return { magic, width: 0, height: 0, bytes: buffer.length };
  }
  return { magic, width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), bytes: buffer.length };
}

const rawLines = readFileSync(acLogPath, 'utf8').split(/\r?\n/);
rawLines.forEach((line, index) => {
  const text = line.trim();
  if (!text || text.startsWith('#')) return;
  const cells = text.split('|');
  if (cells.length !== 5) {
    errors.push('第 ' + (index + 1) + ' 行是 ' + cells.length + ' 列（应为 5 列）: ' + text);
    return;
  }
  const [ac, item, expected, actual, evidence] = cells.map((cell) => cell.trim());
  rows.push({ ac, item, expected, actual, evidence, line: index + 1 });
  if (expected !== actual) {
    errors.push(ac + ' / ' + item + '：期望值「' + expected + '」与实测值「' + actual + '」不相等');
  }
  const evidencePath = join(root, evidence);
  if (!existsSync(evidencePath)) {
    errors.push(ac + ' / ' + item + '：证据文件不存在 ' + evidence);
  } else if (evidence.endsWith('.png')) {
    const info = pngSize(evidence);
    if (info.magic !== '89504e47') errors.push(evidence + '：不是真实 PNG，魔数 ' + info.magic);
  } else if (readFileSync(evidencePath, 'utf8').trim().length === 0) {
    errors.push(evidence + '：证据文件为空');
  }
});

if (rows.length === 0) errors.push('ac-states.log 没有数据行');

// 关键数字必须和原始日志对得上，防止手写漂移
const crossChecks = [
  { item: 'vitest 用例总数', log: 'docs/checks/vitest-all.log', pattern: /Tests\s+(\d+)\s+passed/ },
  { item: 'vitest spec 文件数', log: 'docs/checks/vitest-all.log', pattern: /Test Files\s+(\d+)\s+passed/ },
  { item: 'tsc --noEmit 退出码', log: 'docs/checks/tsc.log', pattern: /EXIT=(\d+)/ },
  { item: 'vite build 退出码', log: 'docs/checks/build.log', pattern: /EXIT=(\d+)/ },
  { item: '反向对照全部变红数量', log: 'docs/checks/reverse-controls.log', pattern: /ALL\s+(\d+)\s+CONTROLS WENT RED/ },
];

for (const check of crossChecks) {
  const text = readLog(check.log);
  const match = text.match(check.pattern);
  if (!match) {
    errors.push(check.log + ' 里找不到用于核对「' + check.item + '」的数字');
    continue;
  }
  const row = rows.find((candidate) => candidate.item === check.item);
  if (!row) {
    errors.push('ac-states.log 缺少状态项: ' + check.item);
    continue;
  }
  if (row.actual !== match[1]) {
    errors.push(check.item + '：ac-states.log 写 ' + row.actual + '，原始日志是 ' + match[1]);
  }
}

// 截图清单与真实 PNG 必须一致
const shotsLog = readLog('docs/checks/screenshots.log');
const shots = shotsLog
  .split(/\r?\n/)
  .filter((line) => line.trim() && !line.startsWith('#'))
  .map((line) => line.split('|'));
if (shots.length === 0) errors.push('screenshots.log 没有截图行');
for (const shot of shots) {
  if (shot.length < 5) {
    errors.push('screenshots.log 行列数不足: ' + shot.join('|'));
    continue;
  }
  const [fileName, width, height, bytes, magic] = shot;
  const relative = 'docs/evidence/' + fileName;
  if (!existsSync(join(root, relative))) {
    errors.push('截图不存在: ' + relative);
    continue;
  }
  const info = pngSize(relative);
  if (info.magic !== magic) errors.push(fileName + '：清单魔数 ' + magic + '，实际 ' + info.magic);
  if (String(info.width) !== width || String(info.height) !== height) {
    errors.push(fileName + '：清单尺寸 ' + width + 'x' + height + '，实际 ' + info.width + 'x' + info.height);
  }
  if (String(info.bytes) !== bytes) errors.push(fileName + '：清单字节 ' + bytes + '，实际 ' + info.bytes);
}

// 反向对照日志必须记录到变红
for (let index = 1; index <= 4; index += 1) {
  const text = readLog('docs/checks/reverse-control-' + index + '.log');
  if (!text.includes('变红，符合预期')) errors.push('reverse-control-' + index + '.log 未记录变红');
  const exitMatch = text.match(/实测退出码: (\d+)/);
  if (!exitMatch || exitMatch[1] === '0') errors.push('reverse-control-' + index + '.log 的退出码不是失败码');
}

if (errors.length > 0) {
  console.error('EVIDENCE FAILED');
  for (const error of errors) console.error('  - ' + error);
  process.exit(1);
}

console.log('EVIDENCE OK rows=' + rows.length + ' screenshots=' + shots.length);
