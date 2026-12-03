import type { MediaItem } from '../types';

export interface TypeFilter {
  id: string;
  label: string;
  value: string;
}

export const TYPE_FILTERS: TypeFilter[] = [
  { id: 'all', label: '全部', value: 'all' },
  { id: 'jpeg', label: 'JPG', value: 'image/jpeg' },
  { id: 'png', label: 'PNG', value: 'image/png' },
  { id: 'webp', label: 'WebP', value: 'image/webp' },
];

export function thumbnailOf(item: MediaItem): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${item.width}" height="${item.height}" viewBox="0 0 ${item.width} ${item.height}">` +
    `<rect width="100%" height="100%" fill="${item.swatch}"/>` +
    `<circle cx="${Math.round(item.width * 0.72)}" cy="${Math.round(item.height * 0.3)}" r="${Math.round(item.height * 0.18)}" fill="rgba(255,255,255,0.34)"/>` +
    `<rect x="0" y="${Math.round(item.height * 0.66)}" width="100%" height="${Math.round(item.height * 0.34)}" fill="rgba(12,24,48,0.28)"/>` +
    '</svg>';
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}
