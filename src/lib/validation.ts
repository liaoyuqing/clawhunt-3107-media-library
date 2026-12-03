import {
  ACCEPTED_EXTENSIONS,
  ACCEPTED_MIME_TYPES,
  CHUNK_BYTES,
  MAX_ALT_LENGTH,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_MB,
} from './config';

export interface FileLike {
  name: string;
  size: number;
  type: string;
}

export type RejectionCode = 'size' | 'type';

export interface FileValidation {
  ok: boolean;
  code?: RejectionCode;
  message?: string;
}

export function formatMegabytes(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(2);
}

export function normalizeAltText(raw: string): string {
  return raw.trim();
}

export function isAltTextEmpty(raw: string): boolean {
  return normalizeAltText(raw).length === 0;
}

export function altTextCounter(raw: string): string {
  return `${raw.length}/${MAX_ALT_LENGTH}`;
}

export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : '';
}

export function isAcceptedType(file: FileLike): boolean {
  const ext = extensionOf(file.name);
  if (ext && !(ACCEPTED_EXTENSIONS as readonly string[]).includes(ext)) return false;
  if (file.type && !(ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type)) return false;
  return true;
}

/** 选文件即校验：超限与格式不合规都在本地拦下，绝不进入上传队列。 */
export function validateFile(file: FileLike): FileValidation {
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      code: 'size',
      message: `「${file.name}」为 ${formatMegabytes(file.size)} MB，超过 ${MAX_UPLOAD_MB} MB 上限，已拦截，未发出上传请求`,
    };
  }
  if (!isAcceptedType(file)) {
    return {
      ok: false,
      code: 'type',
      message: `「${file.name}」格式不支持，仅接受 JPG / PNG / WebP`,
    };
  }
  return { ok: true };
}

export function chunkCountOf(sizeBytes: number): number {
  return Math.max(1, Math.ceil(sizeBytes / CHUNK_BYTES));
}
