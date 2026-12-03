import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import MediaLibraryPage from '../pages/MediaLibraryPage';
import { resetMockApi, setMockLatency } from '../lib/mockApi';
import { innerInput } from '../test/dom';

describe('媒体库列表与 MediaPicker', () => {
  beforeEach(() => {
    resetMockApi();
    setMockLatency(0);
  });

  it('网格展示缩略图、文件名、尺寸与引用次数', async () => {
    render(<MediaLibraryPage />);
    await screen.findByTestId('media-card-m-1001');

    expect(screen.getByTestId('media-name-m-1001').textContent).toBe('exhibition-hall.png');
    expect(screen.getByTestId('media-dims-m-1001').textContent).toContain('1600×900');
    expect(screen.getByTestId('media-refs-m-1001').textContent).toContain('引用 3 次');
    expect(screen.getByTestId('media-count').textContent).toContain('共 8 个媒体');
    const thumb = screen.getByTestId('media-card-m-1001').querySelector('img');
    expect(thumb?.getAttribute('src')?.startsWith('data:image/svg+xml')).toBe(true);
  });

  it('按文件名搜索会实时缩小结果集', async () => {
    const user = userEvent.setup();
    render(<MediaLibraryPage />);
    await screen.findByTestId('media-card-m-1003');

    await user.type(innerInput('search-input'), 'logo');
    await waitFor(() => {
      expect(screen.getByTestId('media-count').textContent).toContain('共 1 个媒体');
    });
    expect(screen.getByTestId('media-name-m-1003').textContent).toBe('logo-mark.webp');
  });

  it('按类型筛选只保留对应格式', async () => {
    const user = userEvent.setup();
    render(<MediaLibraryPage />);
    await screen.findByTestId('media-card-m-1001');

    await user.click(screen.getByTestId('filter-png'));
    await waitFor(() => {
      expect(screen.getByTestId('media-count').textContent).toContain('共 3 个媒体');
    });
    expect(screen.queryByTestId('media-card-m-1002')).toBeNull();
  });

  it('MediaPicker 选择一张图后把结果回传给调用方', async () => {
    const user = userEvent.setup();
    render(<MediaLibraryPage />);
    await screen.findByTestId('media-card-m-1001');

    await user.click(screen.getByTestId('picker-open'));
    await screen.findByTestId('picker-dialog');
    await waitFor(() => {
      expect(screen.getByTestId('picker-item-m-1003')).toBeInTheDocument();
    });
    await user.click(screen.getByTestId('picker-item-m-1003'));
    expect(screen.getByTestId('picker-selection').textContent).toContain('logo-mark.webp');
    await user.click(screen.getByTestId('picker-confirm'));

    await waitFor(() => {
      expect(screen.getByTestId('picked-line').textContent).toContain('logo-mark.webp');
    });
  });
});
