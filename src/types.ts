export type MediaKind = 'image/jpeg' | 'image/png' | 'image/webp';

export interface MediaItem {
  id: string;
  fileName: string;
  mimeType: MediaKind;
  width: number;
  height: number;
  sizeBytes: number;
  altText: string;
  swatch: string;
  createdAt: string;
  refCount: number;
}

export interface MediaReference {
  pageId: string;
  pageName: string;
  pagePath: string;
}

export type CropPresetId = '16:9' | '4:3' | '1:1' | '2:3' | 'free';

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropParams extends CropRect {
  presetId: CropPresetId;
  ratio: number;
}

export interface CropState {
  presetId: CropPresetId;
  ratio: number;
  rect: CropRect;
}

export interface UploadRequest {
  file: File;
  altText: string;
  crop: CropParams;
}

export interface UploadRecord {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  altText: string;
  crop: CropParams;
  chunkCount: number;
}
