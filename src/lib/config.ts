// 所有可配置项只从构建期环境变量读取；令牌不落任何浏览器存储。

const DEFAULT_MAX_UPLOAD_MB = 5;

function readMaxUploadMb(): number {
  const raw = import.meta.env.VITE_MAX_UPLOAD_MB;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_UPLOAD_MB;
}

export const MAX_UPLOAD_MB = readMaxUploadMb();
export const MAX_UPLOAD_BYTES = Math.round(MAX_UPLOAD_MB * 1024 * 1024);
export const MAX_ALT_LENGTH = 60;
export const CHUNK_BYTES = 1024 * 1024;

export const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const ACCEPTED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'] as const;

export function readApiToken(): string {
  return String(import.meta.env.VITE_API_TOKEN ?? '').trim();
}

export function apiAuthHeaders(): Record<string, string> {
  const token = readApiToken();
  return token ? { 'x-api-token': token } : {};
}
