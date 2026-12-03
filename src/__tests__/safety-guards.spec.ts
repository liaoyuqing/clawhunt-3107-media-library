import { describe, expect, it } from 'vitest';

// 用 Vite 的 raw 导入把 src 下的源码当文本读进来，不依赖 node 内置模块，测试环境无需 node 类型。
const sources = import.meta.glob('/src/**/*.{ts,tsx}', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const appFiles = Object.keys(sources)
  .filter((file) => !file.includes('/src/__tests__/') && !file.includes('/src/test/'))
  .sort();

function read(file: string): string {
  const content = sources[file];
  if (typeof content !== 'string') {
    throw new Error('读不到源码: ' + file);
  }
  return content;
}

describe('安全姿态守卫', () => {
  it('页面代码不写入浏览器存储', () => {
    expect(appFiles.length).toBeGreaterThan(10);
    for (const file of appFiles) {
      const content = read(file);
      expect(content, file).not.toContain('localStorage');
      expect(content, file).not.toContain('sessionStorage');
      expect(content, file).not.toContain('document.cookie');
    }
  });

  it('不使用 HTML 注入入口', () => {
    for (const file of appFiles) {
      const content = read(file);
      expect(content, file).not.toContain('dangerouslySetInnerHTML');
      expect(content, file).not.toContain('innerHTML');
    }
  });

  it('令牌只从构建期环境变量读取，且请求头由 mockApi 统一注入', () => {
    const config = read('/src/lib/config.ts');
    expect(config).toContain('import.meta.env.VITE_API_TOKEN');
    const mockApi = read('/src/lib/mockApi.ts');
    expect(mockApi).toContain('apiAuthHeaders');
  });

  it('页面代码不发起真实网络请求', () => {
    for (const file of appFiles) {
      const content = read(file);
      expect(content, file).not.toContain('XMLHttpRequest');
      expect(content, file).not.toContain('navigator.sendBeacon');
      expect(/\bfetch\(/.test(content), file).toBe(false);
    }
  });

  it('缩略图只用内联 data URI，不引用外部图片域名', () => {
    const display = read('/src/lib/display.ts');
    expect(display).toContain('data:image/svg+xml');
    expect(display).not.toContain('https://');
  });
});
