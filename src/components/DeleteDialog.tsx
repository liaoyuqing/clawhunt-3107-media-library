import { Button, Dialog } from 'tdesign-react';
import type { MediaItem, MediaReference } from '../types';

interface DeleteDialogProps {
  visible: boolean;
  media: MediaItem | null;
  references: MediaReference[];
  onClose: () => void;
  onConfirm: () => void;
}

export default function DeleteDialog({ visible, media, references, onClose, onConfirm }: DeleteDialogProps) {
  if (!visible || !media) return null;
  const blocked = references.length > 0;

  const footer = blocked ? (
    <div className="dialog-footer">
      <Button variant="outline" data-testid="delete-close" onClick={onClose}>知道了</Button>
      <Button data-testid="confirm-delete" disabled onClick={onConfirm}>删除</Button>
    </div>
  ) : (
    <div className="dialog-footer">
      <Button variant="outline" data-testid="delete-close" onClick={onClose}>取消</Button>
      <Button data-testid="confirm-delete" theme="danger" onClick={onConfirm}>确认删除</Button>
    </div>
  );

  return (
    <Dialog
      visible={visible}
      header={blocked ? '无法删除：媒体正被引用' : '确认删除媒体'}
      footer={footer}
      onClose={onClose}
      width={560}
    >
      <div className="delete-dialog" data-testid="delete-dialog">
        <p className="delete-file" data-testid="delete-file-name">{media.fileName}</p>
        {blocked ? (
          <>
            <p className="delete-desc">
              这张图片正被 {references.length} 个页面引用，删除会导致页面图片失效。请先在下列页面替换后再删除。
            </p>
            <ul className="reference-list" data-testid="reference-list">
              {references.map((reference) => (
                <li key={reference.pageId} className="reference-item" data-testid="reference-item">
                  <span className="reference-name" data-testid={`reference-name-${reference.pageId}`}>{reference.pageName}</span>
                  <span className="reference-path">{reference.pagePath}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="delete-desc">删除后不可恢复，确认删除这张媒体？</p>
        )}
      </div>
    </Dialog>
  );
}
