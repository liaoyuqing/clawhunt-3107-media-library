import { useRef, useState } from 'react';
import { Alert, Button, Dialog, Input, Progress, Tooltip } from 'tdesign-react';
import CropPanel, { createCropState, describeCrop } from './CropPanel';
import { MAX_ALT_LENGTH, MAX_UPLOAD_MB } from '../lib/config';
import { chunkCountOf, altTextCounter, isAltTextEmpty, normalizeAltText, validateFile } from '../lib/validation';
import { createTimerProgressDriver, readProgressStepMs } from '../lib/progress';
import type { ProgressDriver } from '../lib/progress';
import { uploadMedia } from '../lib/mockApi';
import type { CropState, MediaItem } from '../types';

type RowStatus = 'waiting' | 'uploading' | 'done' | 'failed';

interface UploadRow {
  key: string;
  file: File;
  percent: number;
  status: RowStatus;
  message?: string;
}

interface Rejection {
  key: string;
  fileName: string;
  message: string;
}

interface UploadDialogProps {
  visible: boolean;
  onClose: () => void;
  onUploaded: (items: MediaItem[]) => void;
  progressDriver?: ProgressDriver;
}

let rowSeed = 0;

function nextRowKey(file: File): string {
  rowSeed += 1;
  return `row-${rowSeed}-${file.name}`;
}

export default function UploadDialog({ visible, onClose, onUploaded, progressDriver }: UploadDialogProps) {
  const [altText, setAltText] = useState('');
  const [rows, setRows] = useState<UploadRow[]>([]);
  const [rejections, setRejections] = useState<Rejection[]>([]);
  const [crop, setCrop] = useState<CropState>(() => createCropState('16:9'));
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadedRef = useRef<MediaItem[]>([]);

  if (!visible) return null;

  function updateRow(key: string, patch: Partial<UploadRow>) {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function addFiles(files: File[]) {
    if (files.length === 0) return;
    const accepted: UploadRow[] = [];
    const rejected: Rejection[] = [];
    files.forEach((file) => {
      const verdict = validateFile(file);
      if (verdict.ok) {
        accepted.push({ key: nextRowKey(file), file, percent: 0, status: 'waiting' });
      } else {
        rejected.push({ key: nextRowKey(file), fileName: file.name, message: verdict.message ?? '文件未通过校验' });
      }
    });
    if (accepted.length > 0) setRows((prev) => [...prev, ...accepted]);
    if (rejected.length > 0) setRejections((prev) => [...prev, ...rejected]);
    setSummary('');
  }

  function handleFileInput(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files ? Array.from(event.target.files) : [];
    addFiles(picked);
    event.target.value = '';
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const dropped = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : [];
    addFiles(dropped);
  }

  async function runRow(row: UploadRow, alt: string, cropParams: CropState) {
    updateRow(row.key, { status: 'uploading', percent: 0, message: undefined });
    try {
      const chunkCount = chunkCountOf(row.file.size);
      const driver = progressDriver ?? createTimerProgressDriver(chunkCount, readProgressStepMs());
      await driver.run((percent) => updateRow(row.key, { percent }));
      const item = await uploadMedia({
        file: row.file,
        altText: alt,
        crop: {
          presetId: cropParams.presetId,
          ratio: cropParams.ratio,
          ...cropParams.rect,
        },
      });
      uploadedRef.current.push(item);
      updateRow(row.key, { status: 'done', percent: 100, message: '上传完成' });
      return true;
    } catch (error) {
      updateRow(row.key, { status: 'failed', message: (error as Error).message });
      return false;
    }
  }

  async function handleStart() {
    const alt = normalizeAltText(altText);
    if (isAltTextEmpty(altText)) return;
    const queue = rows.filter((row) => row.status === 'waiting' || row.status === 'failed');
    if (queue.length === 0) return;
    uploadedRef.current = [];
    setUploading(true);
    setSummary('');
    let ok = 0;
    for (const row of queue) {
      const done = await runRow(row, alt, crop);
      if (done) ok += 1;
    }
    setUploading(false);
    setSummary(`已上传 ${ok} 个文件，失败 ${queue.length - ok} 个`);
    if (uploadedRef.current.length > 0) onUploaded([...uploadedRef.current]);
    uploadedRef.current = [];
  }

  async function handleRetry(row: UploadRow) {
    const alt = normalizeAltText(altText);
    if (isAltTextEmpty(altText)) return;
    setUploading(true);
    uploadedRef.current = [];
    const done = await runRow(row, alt, crop);
    setUploading(false);
    if (done && uploadedRef.current.length > 0) onUploaded([...uploadedRef.current]);
    uploadedRef.current = [];
    setSummary(done ? '重试成功' : '重试仍失败');
  }

  const altEmpty = isAltTextEmpty(altText);
  const pendingCount = rows.filter((row) => row.status === 'waiting' || row.status === 'failed').length;
  const disabledReason = uploading
    ? '正在上传，请稍候'
    : altEmpty
      ? '替代文本不能为空（纯空白也视为空），上传按钮已禁用'
      : pendingCount === 0
        ? '请先选择要上传的文件'
        : '';
  const canUpload = disabledReason === '';

  const footer = (
    <div className="dialog-footer">
      <Button variant="outline" data-testid="upload-close" onClick={onClose}>关闭</Button>
      <Tooltip content={disabledReason || '按当前替代文本与裁剪参数上传'} theme="default">
        <Button data-testid="start-upload" disabled={!canUpload} onClick={handleStart}>开始上传</Button>
      </Tooltip>
    </div>
  );

  return (
    <Dialog visible={visible} header="上传媒体" footer={footer} onClose={onClose} width={720}>
      <div className="upload-dialog" data-testid="upload-dialog">
        <div
          className="drop-zone"
          data-testid="drop-zone"
          onDrop={handleDrop}
          onDragOver={(event) => event.preventDefault()}
        >
          <p className="drop-zone__title">把图片拖到这里，或点击选择文件</p>
          <p className="drop-zone__hint">支持 JPG / PNG / WebP，单文件不超过 {MAX_UPLOAD_MB} MB，可多选</p>
          <input
            ref={fileInputRef}
            className="visually-hidden"
            data-testid="file-input"
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={handleFileInput}
          />
          <Button variant="outline" data-testid="pick-files" onClick={() => fileInputRef.current?.click()}>
            选择文件
          </Button>
        </div>

        {rejections.length > 0 ? (
          <ul className="rejection-list" data-testid="rejection-list">
            {rejections.map((item) => (
              <li key={item.key} data-testid="rejection-item">
                <Alert theme="error" message={item.message} />
              </li>
            ))}
          </ul>
        ) : null}

        <section className="alt-section">
          <Input
            label="替代文本"
            data-testid="alt-input"
            value={altText}
            maxlength={MAX_ALT_LENGTH}
            onChange={(next) => setAltText(String(next).slice(0, MAX_ALT_LENGTH))}
          />
          <span className="alt-counter" data-testid="alt-counter">{altTextCounter(altText)}</span>
          <p className="alt-hint">必填，不超过 {MAX_ALT_LENGTH} 字；纯空白视为未填写。</p>
        </section>

        <CropPanel value={crop} onChange={setCrop} />
        <p className="crop-param-line" data-testid="crop-param-line">提交参数：{describeCrop(crop)}</p>

        {rows.length > 0 ? (
          <ul className="upload-rows" data-testid="upload-rows">
            {rows.map((row) => {
              const chunks = chunkCountOf(row.file.size);
              const doneChunks = Math.min(chunks, Math.ceil((row.percent / 100) * chunks));
              return (
                <li key={row.key} className="upload-row" data-testid={`upload-row-${row.key}`}>
                  <div className="upload-row__head">
                    <span className="upload-row__name">{row.file.name}</span>
                    <span className="upload-row__status" data-testid={`row-status-${row.key}`}>
                      {row.status === 'done' ? '完成' : row.status === 'failed' ? '失败' : row.status === 'uploading' ? '上传中' : '待上传'}
                    </span>
                  </div>
                  <Progress percentage={row.percent} theme="line" />
                  <div className="upload-row__meta">
                    <span data-testid={`progress-percent-${row.key}`}>{row.percent}%</span>
                    <span data-testid={`progress-chunks-${row.key}`}>{doneChunks}/{chunks} 分片</span>
                  </div>
                  {row.status === 'failed' ? (
                    <div className="upload-row__error">
                      <span data-testid={`row-error-${row.key}`}>{row.message}</span>
                      <Button size="small" variant="text" data-testid={`retry-${row.key}`} onClick={() => void handleRetry(row)}>重试</Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}

        {summary ? <p className="upload-summary" data-testid="upload-summary">{summary}</p> : null}
        {disabledReason ? <p className="upload-hint" data-testid="upload-disabled-reason">{disabledReason}</p> : null}
      </div>
    </Dialog>
  );
}
