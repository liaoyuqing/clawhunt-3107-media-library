#!/usr/bin/env node
// 反向对照：逐个把关键判据改坏，跑对应用例，必须变红；随后原样还原并复跑，必须变绿。
// 任何一处「改坏后仍然通过」都说明判据恒过，脚本以退出码 1 结束。
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const checksDir = join(root, 'docs', 'checks');

const controls = [
  {
    id: 1,
    title: '去掉「替代文本为空时上传按钮禁用」',
    file: 'src/components/UploadDialog.tsx',
    find: 'disabled={!canUpload}',
    replace: 'disabled={false}',
    spec: 'src/__tests__/ac1-alt-disabled.spec.tsx',
  },
  {
    id: 2,
    title: '去掉「文件大小超过上限的本地预检」',
    file: 'src/lib/validation.ts',
    find: 'if (file.size > MAX_UPLOAD_BYTES) {',
    replace: 'if (false) {',
    spec: 'src/__tests__/ac2-size-limit.spec.tsx',
  },
  {
    id: 3,
    title: '去掉「删除受阻弹窗的引用页面列表」',
    file: 'src/components/DeleteDialog.tsx',
    find: 'const blocked = references.length > 0;',
    replace: 'const blocked = false;',
    spec: 'src/__tests__/ac3-delete-references.spec.tsx',
  },
  {
    id: 4,
    title: '把裁剪框比例写死（预设切换不再改变裁剪框）',
    file: 'src/components/CropPanel.tsx',
    find: 'data-ratio={String(value.ratio)}',
    replace: 'data-ratio="1.5"',
    spec: 'src/__tests__/crop-presets.spec.tsx',
  },
];

const tailLines = 26;

function runSpec(spec) {
  try {
    const output = execSync('npx --no-install vitest run ' + spec, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 300000,
    });
    return { code: 0, output };
  } catch (error) {
    const stdout = typeof error.stdout === 'string' ? error.stdout : '';
    const stderr = typeof error.stderr === 'string' ? error.stderr : '';
    return { code: typeof error.status === 'number' ? error.status : 1, output: stdout + stderr };
  }
}

function failingLines(output) {
  return output
    .split(/\r?\n/)
    .filter((line) => /\u00d7|FAIL|AssertionError/.test(line))
    .slice(0, 8);
}

let allRed = true;
let restoreOk = true;

for (const control of controls) {
  const filePath = join(root, control.file);
  const original = readFileSync(filePath, 'utf8');
  const occurrences = original.split(control.find).length - 1;
  if (occurrences !== 1) {
    console.error('对照 ' + control.id + ' 的注入点匹配 ' + occurrences + ' 次（应为 1 次），终止');
    process.exit(2);
  }

  let result;
  try {
    writeFileSync(filePath, original.replace(control.find, control.replace), 'utf8');
    result = runSpec(control.spec);
  } finally {
    writeFileSync(filePath, original, 'utf8');
  }
  const restored = readFileSync(filePath, 'utf8') === original;
  if (!restored) restoreOk = false;

  const red = result.code !== 0;
  if (!red) allRed = false;

  const lines = [
    '# 反向对照 ' + control.id + '：' + control.title,
    '文件: ' + control.file,
    '注入: ' + control.find,
    '改为: ' + control.replace,
    '命令: npx vitest run ' + control.spec,
    '期望: 测试失败（退出码非 0）',
    '实测退出码: ' + result.code,
    '判定: ' + (red ? '变红，符合预期' : '仍然通过，判据恒过，不符合预期'),
    '还原后与原文一致: ' + restored,
    '失败用例（摘自输出）:',
    ...failingLines(result.output).map((line) => '  ' + line.trim()),
    '--- 输出尾部 ---',
    ...result.output.split(/\r?\n/).slice(-tailLines),
    '',
  ];
  writeFileSync(join(checksDir, 'reverse-control-' + control.id + '.log'), lines.join('\n') + '\n', 'utf8');
  console.log('CONTROL ' + control.id + ' exit=' + result.code + ' red=' + red + ' restored=' + restored);
}

// 还原后做一次正向复跑，证明前面变红不是环境问题
const positive = runSpec('src/__tests__/ac1-alt-disabled.spec.tsx');
const positiveLines = [
  '# 正向复跑（反向对照全部还原之后）',
  '命令: npx vitest run src/__tests__/ac1-alt-disabled.spec.tsx',
  '期望: 通过（退出码 0）',
  '实测退出码: ' + positive.code,
  '',
  ...positive.output.split(/\r?\n/).slice(-tailLines),
  '',
];
writeFileSync(join(checksDir, 'reverse-control-restore.log'), positiveLines.join('\n') + '\n', 'utf8');
console.log('RESTORE exit=' + positive.code);

if (!allRed || positive.code !== 0 || !restoreOk) {
  console.error('反向对照未全部变红或还原失败');
  process.exit(1);
}
console.log('ALL ' + controls.length + ' CONTROLS WENT RED');
