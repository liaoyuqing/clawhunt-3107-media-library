import { useEffect, useState } from 'react';
import { Button, Dialog, Input } from 'tdesign-react';
import { fetchMediaList } from '../lib/mockApi';
import type { MediaItem } from '../types';
import { TYPE_FILTERS, thumbnailOf } from '../lib/display';

interface MediaPickerProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (item: MediaItem) => void;
}

export default function MediaPicker({ visible, onClose, onConfirm }: MediaPickerProps) {
  const [keyword, setKeyword] = useState('');
  const [mimeType, setMimeType] = useState('all');
  const [items, setItems] = useState<MediaItem[]>([]);
  const [selectedId, setSelectedId] = useState('');

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    void fetchMediaList({ keyword, mimeType }).then((list) => {
      if (!cancelled) setItems(list);
    });
    return () => {
      cancelled = true;
    };
  }, [visible, keyword, mimeType]);

  if (!visible) return null;
  const selected = items.find((item) => item.id === selectedId) ?? null;

  const footer = (
    <div className="dialog-footer">
      <Button variant="outline" data-testid="picker-cancel" onClick={onClose}>取消</Button>
      <Button data-testid="picker-confirm" disabled={!selected} onClick={() => selected && onConfirm(selected)}>
        确定选择
      </Button>
    </div>
  );

  return (
    <Dialog visible={visible} header="选择媒体" footer={footer} onClose={onClose} width={820}>
      <div className="media-picker" data-testid="picker-dialog">
        <div className="toolbar">
          <Input
            data-testid="picker-search"
            value={keyword}
            onChange={(next) => setKeyword(String(next))}
          />
          <div className="chips">
            {TYPE_FILTERS.map((filter) => (
              <Button
                key={filter.id}
                size="small"
                data-testid={`picker-filter-${filter.id}`}
                variant={mimeType === filter.value ? 'base' : 'outline'}
                onClick={() => setMimeType(filter.value)}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        </div>
        <div className="picker-grid">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`picker-item${selectedId === item.id ? ' is-selected' : ''}`}
              data-testid={`picker-item-${item.id}`}
              data-selected={selectedId === item.id ? 'true' : 'false'}
              onClick={() => setSelectedId(item.id)}
            >
              <img src={thumbnailOf(item)} alt={item.altText} />
              <span className="picker-item__name">{item.fileName}</span>
            </button>
          ))}
        </div>
        <p className="picker-hint" data-testid="picker-selection">
          {selected ? `已选择：${selected.fileName}` : '尚未选择'}
        </p>
      </div>
    </Dialog>
  );
}
