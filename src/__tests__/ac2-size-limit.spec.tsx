import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import MediaLibraryPage from '../pages/MediaLibraryPage';
import { MAX_UPLOAD_BYTES } from '../lib/config';
import { getUploadRequestCount, resetMockApi, setMockLatency } from '../lib/mockApi';
import { dropFiles, innerInput, isUploadDisabled, makeImageFile, pickFiles } from '../test/dom';

const SIX_MB = 6 * 1024 * 1024;

describe('AC2 选择 6MB 图片时前端直接提示超限且不发出上传请求', () => {
  beforeEach(() => {
    resetMockApi();
    setMockLatency(0);
  });

  async function openDialogAndFillAlt(): Promise<void> {
    const user = userEvent.setup();
    render(<MediaLibraryPage />);
    await user.click(screen.getByTestId('upload-open'));
    await screen.findByTestId('upload-dialog');
    await user.type(innerInput('alt-input'), '展厅全景照片');
  }

  it('6MB 图片被立即拦截并提示超过上限', async () => {
    await openDialogAndFillAlt();
    pickFiles([makeImageFile('oversize-hall.png', SIX_MB)]);

    const rejection = await screen.findByTestId('rejection-item');
    expect(rejection.textContent).toContain('6.00 MB');
    expect(rejection.textContent).toContain('超过 5 MB 上限');
    expect(rejection.textContent).toContain('未发出上传请求');
  });

  it('超限文件不进入上传队列，点击上传按钮也不会发出请求', async () => {
    const user = userEvent.setup();
    await openDialogAndFillAlt();
    pickFiles([makeImageFile('oversize-hall.png', SIX_MB)]);
    await screen.findByTestId('rejection-item');

    expect(screen.queryByTestId('upload-rows')).toBeNull();
    expect(isUploadDisabled()).toBe(true);
    // 即使强制点击，上传请求计数也必须保持 0
    fireEvent.click(screen.getByTestId('start-upload'));
    await user.click(screen.getByTestId('start-upload'));
    expect(getUploadRequestCount()).toBe(0);
  });

  it('恰好在 5MB 上限的文件可以通过校验（判据不是一律拦截）', async () => {
    await openDialogAndFillAlt();
    pickFiles([makeImageFile('boundary-hall.png', MAX_UPLOAD_BYTES)]);
    expect(await screen.findByTestId('upload-rows')).toBeInTheDocument();
    expect(screen.queryByTestId('rejection-list')).toBeNull();
    expect(isUploadDisabled()).toBe(false);
  });

  it('5MB 加 1 字节即被拦截（边界右侧）', async () => {
    await openDialogAndFillAlt();
    pickFiles([makeImageFile('over-by-one.png', MAX_UPLOAD_BYTES + 1)]);
    const rejection = await screen.findByTestId('rejection-item');
    expect(rejection.textContent).toContain('超过 5 MB 上限');
    expect(getUploadRequestCount()).toBe(0);
  });

  it('拖拽进来的 6MB 文件同样被拦截', async () => {
    await openDialogAndFillAlt();
    dropFiles([makeImageFile('dragged-hall.png', SIX_MB)]);
    const rejection = await screen.findByTestId('rejection-item');
    expect(rejection.textContent).toContain('超过 5 MB 上限');
    expect(getUploadRequestCount()).toBe(0);
  });
});
