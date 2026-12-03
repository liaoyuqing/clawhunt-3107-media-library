import { useCallback, useEffect, useState } from 'react';
import { Button, Input, Tag } from 'tdesign-react';
import DeleteDialog from '../components/DeleteDialog';
import MediaPicker from '../components/MediaPicker';
import UploadDialog from '../components/UploadDialog';
import { TYPE_FILTERS, formatSize, thumbnailOf } from '../lib/display';
import { deleteMedia, fetchMediaList, fetchMediaReferences } from '../lib/mockApi';
import type { ProgressDriver } from '../lib/progress';
import type { MediaItem, MediaReference } from '../types';

interface MediaLibraryPageProps {
  progressDriver?: ProgressDriver;
}

export default function MediaLibraryPage({ progressDriver }: MediaLibraryPageProps) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [keyword, setKeyword] = useState('');
  const [mimeType, setMimeType] = useState('all');
  const [uploadVisible, setUploadVisible] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickedItem, setPickedItem] = useState<MediaItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaItem | null>(null);
  const [deleteReferences, setDeleteReferences] = useState<MediaReference[]>([]);
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const list = await fetchMediaList({ keyword, mimeType });
    setItems(list);
  }, [keyword, mimeType]);

  useEffect(() => {
    void load();
  }, [load]);

  async function showReferences(item: MediaItem) {
    const references = await fetchMediaReferences(item.id);
    const names = references.map((reference) => reference.pageName);
    setNotice(
      names.length > 0
        ? `「${item.fileName}」被 ${names.length} 个页面引用：${names.join('、')}`
        : `「${item.fileName}」暂未被任何页面引用`,
    );
  }

  async function requestDelete(item: MediaItem) {
    const references = await fetchMediaReferences(item.id);
    setDeleteTarget(item);
    setDeleteReferences(references);
    setDeleteVisible(true);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const outcome = await deleteMedia(deleteTarget.id);
    if (outcome.ok) {
      setDeleteVisible(false);
      setDeleteTarget(null);
      setNotice(`已删除「${deleteTarget.fileName}」`);
      await load();
      return;
    }
    // 后端兜底：弹窗打开后新增引用时，用接口返回的页面列表重新渲染。
    setDeleteReferences(outcome.references);
    setNotice(`「${deleteTarget.fileName}」仍被引用，已阻止删除`);
  }

  function closeDelete() {
    setDeleteVisible(false);
    setDeleteTarget(null);
    setDeleteReferences([]);
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">官网媒体库</h1>
          <p className="page-subtitle">/site-admin/media · 区块编辑器通过 MediaPicker 复用同一份媒体</p>
        </div>
        <div className="header-actions">
          <Button variant="outline" data-testid="picker-open" onClick={() => setPickerVisible(true)}>
            区块编辑器：选择媒体
          </Button>
          <Button data-testid="upload-open" onClick={() => setUploadVisible(true)}>上传媒体</Button>
        </div>
      </header>

      {notice ? <p className="notice" data-testid="page-notice">{notice}</p> : null}

      <section className="toolbar">
        <div className="search-box">
          <Input
            label="按文件名搜索"
            data-testid="search-input"
            value={keyword}
            onChange={(next) => setKeyword(String(next))}
          />
        </div>
        <div className="chips">
          {TYPE_FILTERS.map((filter) => (
            <Button
              key={filter.id}
              size="small"
              data-testid={`filter-${filter.id}`}
              variant={mimeType === filter.value ? 'base' : 'outline'}
              onClick={() => setMimeType(filter.value)}
            >
              {filter.label}
            </Button>
          ))}
        </div>
        <span className="count" data-testid="media-count">共 {items.length} 个媒体</span>
      </section>

      <ul className="media-grid" data-testid="media-grid">
        {items.map((item) => (
          <li className="media-card" key={item.id} data-testid={`media-card-${item.id}`}>
            <div className="media-thumb">
              <img src={thumbnailOf(item)} alt={item.altText} />
            </div>
            <div className="media-meta">
              <p className="media-name" data-testid={`media-name-${item.id}`}>{item.fileName}</p>
              <p className="media-dims" data-testid={`media-dims-${item.id}`}>
                {item.width}×{item.height} · {formatSize(item.sizeBytes)}
              </p>
              <div className="media-tags">
                <Tag size="small" theme="default" data-testid={`media-refs-${item.id}`}>引用 {item.refCount} 次</Tag>
              </div>
            </div>
            <div className="media-actions">
              <Button size="small" variant="text" data-testid={`btn-refs-${item.id}`} onClick={() => void showReferences(item)}>
                查看引用
              </Button>
              <Button size="small" variant="text" theme="danger" data-testid={`btn-delete-${item.id}`} onClick={() => void requestDelete(item)}>
                删除
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {pickedItem ? (
        <p className="picked-line" data-testid="picked-line">区块编辑器已选择：{pickedItem.fileName}（{pickedItem.width}×{pickedItem.height}）</p>
      ) : null}

      <UploadDialog
        visible={uploadVisible}
        progressDriver={progressDriver}
        onClose={() => setUploadVisible(false)}
        onUploaded={(uploaded) => {
          setNotice(`已上传 ${uploaded.length} 个文件`);
          void load();
        }}
      />

      <MediaPicker
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onConfirm={(item) => {
          setPickedItem(item);
          setPickerVisible(false);
        }}
      />

      <DeleteDialog
        visible={deleteVisible}
        media={deleteTarget}
        references={deleteReferences}
        onClose={closeDelete}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
