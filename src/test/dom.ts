import { act, screen } from '@testing-library/react';

/** TDesign 的 Input 把 data-testid 放在外层包裹节点上，这里统一取到真正的 input。 */
export function innerInput(testId: string): HTMLInputElement {
  const node = screen.getByTestId(testId);
  if (node instanceof HTMLInputElement) return node;
  const inner = node.querySelector('input');
  if (!inner) throw new Error(`节点 ${testId} 内没有 input`);
  return inner as HTMLInputElement;
}

export function byTestIdPrefix(prefix: string): HTMLElement {
  const node = document.querySelector(`[data-testid^="${prefix}"]`);
  if (!node) throw new Error(`找不到 data-testid 前缀为 ${prefix} 的节点`);
  return node as HTMLElement;
}

export function makeImageFile(name: string, sizeBytes: number, type = 'image/png'): File {
  return new File([new Uint8Array(sizeBytes)], name, { type });
}

/** 直接派发 change 事件，绕过 accept 过滤，模拟浏览器把文件交给页面。 */
export function pickFiles(files: File[]): void {
  const input = screen.getByTestId('file-input') as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  act(() => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

export function dropFiles(files: File[]): void {
  const zone = screen.getByTestId('drop-zone');
  const event = new Event('drop', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'dataTransfer', { value: { files } });
  act(() => {
    zone.dispatchEvent(event);
  });
}

export function isUploadDisabled(): boolean {
  const button = screen.getByTestId('start-upload');
  return button.hasAttribute('disabled') || button.getAttribute('aria-disabled') === 'true';
}
