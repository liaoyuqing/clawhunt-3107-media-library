import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import MediaLibraryPage from '../pages/MediaLibraryPage';
import { createManualProgressDriver } from '../lib/progress';
import {
  failNextUpload,
  getFailedUploadCount,
  getUploadRecords,
  getUploadRequestCount,
  resetMockApi,
  setMockLatency,
} from '../lib/mockApi';
import { byTestIdPrefix, innerInput, makeImageFile, pickFiles } from '../test/dom';

describe('上传进度：分片、百分比与失败重试', () => {
  beforeEach(() => {
    resetMockApi();
    setMockLatency(0);
  });

  it('假进度源可确定推进到 100%，上传完成后列表刷新', async () => {
    const driver = createManualProgressDriver();
    const user = userEvent.setup();
    render(<MediaLibraryPage progressDriver={driver} />);
    await user.click(screen.getByTestId('upload-open'));
    await screen.findByTestId('upload-dialog');
    pickFiles([makeImageFile('hall-3mb.png', 3 * 1024 * 1024)]);
    await screen.findByTestId('upload-rows');
    await user.type(innerInput('alt-input'), '展会大厅');

    await user.click(screen.getByTestId('start-upload'));
    expect(byTestIdPrefix('progress-percent-').textContent).toBe('0%');
    expect(byTestIdPrefix('progress-chunks-').textContent).toBe('0/3 分片');

    await act(async () => {
      driver.advance(33);
    });
    expect(byTestIdPrefix('progress-percent-').textContent).toBe('33%');
    expect(byTestIdPrefix('progress-chunks-').textContent).toBe('1/3 分片');

    await act(async () => {
      driver.finish();
    });
    await waitFor(() => {
      expect(byTestIdPrefix('row-status-').textContent).toBe('完成');
    });
    expect(byTestIdPrefix('progress-percent-').textContent).toBe('100%');
    expect(screen.getByTestId('upload-summary').textContent).toContain('已上传 1 个文件');
    expect(getUploadRequestCount()).toBe(1);

    const records = getUploadRecords();
    expect(records).toHaveLength(1);
    expect(records[0].chunkCount).toBe(3);
    expect(records[0].altText).toBe('展会大厅');
    await waitFor(() => {
      expect(screen.getByTestId('media-card-m-2001')).toBeInTheDocument();
    });
  });

  it('上传失败时展示失败原因，点击重试后成功', async () => {
    const driver = createManualProgressDriver();
    const user = userEvent.setup();
    render(<MediaLibraryPage progressDriver={driver} />);
    await user.click(screen.getByTestId('upload-open'));
    await screen.findByTestId('upload-dialog');
    pickFiles([makeImageFile('hall-2mb.png', 2 * 1024 * 1024)]);
    await screen.findByTestId('upload-rows');
    await user.type(innerInput('alt-input'), '前台大厅');

    failNextUpload();
    await user.click(screen.getByTestId('start-upload'));
    await act(async () => {
      driver.finish();
    });

    await waitFor(() => {
      expect(byTestIdPrefix('row-error-').textContent).toContain('分片上传失败');
    });
    expect(getUploadRequestCount()).toBe(1);
    expect(getFailedUploadCount()).toBe(1);

    await user.click(byTestIdPrefix('retry-'));
    await act(async () => {
      driver.finish();
    });
    await waitFor(() => {
      expect(byTestIdPrefix('row-status-').textContent).toBe('完成');
    });
    expect(getUploadRequestCount()).toBe(2);
  });

  it('多选时逐张上传，每张都有独立进度', async () => {
    const driver = createManualProgressDriver();
    const user = userEvent.setup();
    render(<MediaLibraryPage progressDriver={driver} />);
    await user.click(screen.getByTestId('upload-open'));
    await screen.findByTestId('upload-dialog');
    pickFiles([makeImageFile('a.png', 1024 * 1024), makeImageFile('b.jpg', 2 * 1024 * 1024, 'image/jpeg')]);
    await screen.findByTestId('upload-rows');
    await user.type(innerInput('alt-input'), '双图上传');

    await user.click(screen.getByTestId('start-upload'));
    await act(async () => {
      driver.finish();
    });
    await waitFor(() => {
      expect(screen.getAllByTestId(/^progress-percent-/)[0].textContent).toBe('100%');
    });
    await act(async () => {
      driver.finish();
    });
    await waitFor(() => {
      expect(screen.getByTestId('upload-summary').textContent).toContain('已上传 2 个文件');
    });
    expect(getUploadRequestCount()).toBe(2);
  });
});
