import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import MediaLibraryPage from '../pages/MediaLibraryPage';
import { getUploadRequestCount, resetMockApi, setMockLatency } from '../lib/mockApi';
import { innerInput, isUploadDisabled, makeImageFile, pickFiles } from '../test/dom';

describe('AC1 替代文本为空时上传按钮为禁用状态', () => {
  beforeEach(() => {
    resetMockApi();
    setMockLatency(0);
  });

  async function openUploadDialogWithFile(): Promise<HTMLInputElement> {
    const user = userEvent.setup();
    render(<MediaLibraryPage />);
    await user.click(screen.getByTestId('upload-open'));
    expect(await screen.findByTestId('upload-dialog')).toBeInTheDocument();
    pickFiles([makeImageFile('hall.png', 1_200_000)]);
    expect(await screen.findByTestId('upload-rows')).toBeInTheDocument();
    return innerInput('alt-input');
  }

  it('选了合法文件但替代文本为空时，上传按钮禁用并给出原因', async () => {
    const user = userEvent.setup();
    const alt = await openUploadDialogWithFile();
    expect(alt.value).toBe('');
    expect(isUploadDisabled()).toBe(true);
    expect(screen.getByTestId('start-upload')).toHaveAttribute('disabled');
    expect(screen.getByTestId('upload-disabled-reason').textContent).toContain('替代文本不能为空');
    await user.click(screen.getByTestId('start-upload'));
    expect(getUploadRequestCount()).toBe(0);
  });

  it('替代文本只含空白字符时仍视为空，按钮保持禁用', async () => {
    const user = userEvent.setup();
    const alt = await openUploadDialogWithFile();
    await user.type(alt, '   ');
    expect(screen.getByTestId('alt-counter').textContent).toBe('3/60');
    expect(isUploadDisabled()).toBe(true);
    await user.click(screen.getByTestId('start-upload'));
    expect(getUploadRequestCount()).toBe(0);
  });

  it('填写替代文本后按钮恢复可用，计数随输入实时变化', async () => {
    const user = userEvent.setup();
    const alt = await openUploadDialogWithFile();
    await user.type(alt, '展会大厅实拍');
    expect(screen.getByTestId('alt-counter').textContent).toBe('6/60');
    expect(isUploadDisabled()).toBe(false);
    expect(screen.queryByTestId('upload-disabled-reason')).toBeNull();
  });

  it('替代文本上限 60 字，超长输入被输入框自身截断', async () => {
    const user = userEvent.setup();
    const alt = await openUploadDialogWithFile();
    await user.type(alt, '会员空间'.repeat(20));
    expect(alt.value.length).toBeLessThanOrEqual(60);
    expect(screen.getByTestId('alt-counter').textContent).toBe(`${alt.value.length}/60`);
  });
});
