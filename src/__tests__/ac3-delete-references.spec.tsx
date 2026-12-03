import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import MediaLibraryPage from '../pages/MediaLibraryPage';
import { getDeleteRequestCount, resetMockApi, setMockLatency } from '../lib/mockApi';

describe('AC3 删除被引用媒体时弹窗列出引用页面名称', () => {
  beforeEach(() => {
    resetMockApi();
    setMockLatency(0);
  });

  it('点击删除后被引用媒体弹出受阻弹窗，逐条列出三个引用页面名称', async () => {
    const user = userEvent.setup();
    render(<MediaLibraryPage />);
    await screen.findByTestId('media-card-m-1001');

    await user.click(screen.getByTestId('btn-delete-m-1001'));
    const dialog = await screen.findByTestId('delete-dialog');

    expect(screen.getByText('无法删除：媒体正被引用')).toBeInTheDocument();
    expect(screen.getAllByTestId('reference-item')).toHaveLength(3);
    expect(screen.getByTestId('reference-name-page-about').textContent).toBe('关于我们');
    expect(screen.getByTestId('reference-name-page-event-1123').textContent).toBe('活动详情-1123');
    expect(screen.getByTestId('reference-name-page-careers').textContent).toBe('招聘页');
    expect(dialog).toHaveTextContent('关于我们');
    expect(dialog).toHaveTextContent('活动详情-1123');
    expect(dialog).toHaveTextContent('招聘页');
  });

  it('受阻弹窗的删除按钮禁用，且不产生删除请求', async () => {
    const user = userEvent.setup();
    render(<MediaLibraryPage />);
    await screen.findByTestId('media-card-m-1001');
    await user.click(screen.getByTestId('btn-delete-m-1001'));
    await screen.findByTestId('delete-dialog');

    const confirm = screen.getByTestId('confirm-delete');
    expect(confirm).toHaveAttribute('disabled');
    await user.click(confirm);
    expect(getDeleteRequestCount()).toBe(0);
    expect(screen.getByTestId('media-card-m-1001')).toBeInTheDocument();
  });

  it('未被引用的媒体可以正常删除，列表随之刷新', async () => {
    const user = userEvent.setup();
    render(<MediaLibraryPage />);
    await screen.findByTestId('media-card-m-1003');
    await user.click(screen.getByTestId('btn-delete-m-1003'));
    await screen.findByTestId('delete-dialog');

    expect(screen.queryByTestId('reference-list')).toBeNull();
    await user.click(screen.getByTestId('confirm-delete'));
    await waitFor(() => expect(screen.queryByTestId('media-card-m-1003')).toBeNull());
    expect(getDeleteRequestCount()).toBe(1);
  });

  it('「查看引用」直接给出引用页面名称与引用次数', async () => {
    const user = userEvent.setup();
    render(<MediaLibraryPage />);
    await screen.findByTestId('media-card-m-1005');
    expect(screen.getByTestId('media-refs-m-1005').textContent).toContain('引用 2 次');

    await user.click(screen.getByTestId('btn-refs-m-1005'));
    await waitFor(() => {
      expect(screen.getByTestId('page-notice').textContent).toContain('活动详情-1123');
    });
    expect(screen.getByTestId('page-notice').textContent).toContain('往期活动图集');
  });
});
