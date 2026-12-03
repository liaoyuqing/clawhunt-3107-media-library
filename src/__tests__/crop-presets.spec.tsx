import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import MediaLibraryPage from '../pages/MediaLibraryPage';
import { createManualProgressDriver } from '../lib/progress';
import { getUploadRecords, resetMockApi, setMockLatency } from '../lib/mockApi';
import { innerInput, makeImageFile, pickFiles } from '../test/dom';

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  render(<MediaLibraryPage />);
  await user.click(screen.getByTestId('upload-open'));
  await screen.findByTestId('upload-dialog');
}

describe('裁剪预设与裁剪参数提交', () => {
  beforeEach(() => {
    resetMockApi();
    setMockLatency(0);
  });

  it('预设共四项（三个固定比例 + 自由比例），切换后裁剪框比例与预期一致', async () => {
    const user = userEvent.setup();
    await openDialog(user);

    const buttons = screen.getAllByTestId(/^preset-/);
    expect(buttons).toHaveLength(4);
    expect(buttons.map((node) => node.textContent?.trim())).toEqual([
      '16:9 横幅',
      '4:3 卡片',
      '1:1 logo',
      '自由比例',
    ]);

    const box = screen.getByTestId('crop-box');
    expect(Number(box.getAttribute('data-ratio'))).toBeCloseTo(16 / 9, 3);
    expect(box.getAttribute('data-preset')).toBe('16:9');

    await user.click(screen.getByTestId('preset-4:3'));
    expect(Number(screen.getByTestId('crop-box').getAttribute('data-ratio'))).toBeCloseTo(4 / 3, 3);

    await user.click(screen.getByTestId('preset-1:1'));
    const square = screen.getByTestId('crop-box');
    expect(Number(square.getAttribute('data-ratio'))).toBeCloseTo(1, 3);
    expect(square.getAttribute('data-preset')).toBe('1:1');
  });

  it('自由比例下改宽高，裁剪框比例随之换算', async () => {
    const user = userEvent.setup();
    await openDialog(user);
    await user.click(screen.getByTestId('preset-free'));

    const widthInput = innerInput('free-width');
    fireEvent.change(widthInput, { target: { value: '50' } });
    // 画框 3:2，宽 50%（150px）、高 100%（200px）→ 0.75
    expect(Number(screen.getByTestId('crop-box').getAttribute('data-ratio'))).toBeCloseTo(0.75, 2);
    expect(screen.getByTestId('crop-desc').textContent).toContain('free');
  });

  it('裁剪参数随上传请求提交，前端不生成派生图', async () => {
    const driver = createManualProgressDriver();
    const user = userEvent.setup();
    render(<MediaLibraryPage progressDriver={driver} />);
    await user.click(screen.getByTestId('upload-open'));
    await screen.findByTestId('upload-dialog');
    await user.click(screen.getByTestId('preset-1:1'));
    pickFiles([makeImageFile('logo-mark.png', 512 * 1024)]);
    await screen.findByTestId('upload-rows');
    await user.type(innerInput('alt-input'), '平台标识');

    expect(document.querySelector('canvas')).toBeNull();
    await user.click(screen.getByTestId('start-upload'));
    await act(async () => {
      driver.finish();
    });

    await waitFor(() => {
      expect(getUploadRecords()).toHaveLength(1);
    });
    const record = getUploadRecords()[0];
    expect(record.crop.presetId).toBe('1:1');
    expect(record.crop.ratio).toBeCloseTo(1, 3);
    expect(record.crop.width).toBeCloseTo(66.67, 1);
    expect(record.crop.height).toBeCloseTo(100, 1);
    expect(record.crop.x).toBeCloseTo(16.67, 1);
    expect(record.crop.y).toBeCloseTo(0, 1);
    expect(document.querySelector('canvas')).toBeNull();
  });
});
