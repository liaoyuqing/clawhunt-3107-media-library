import { apiAuthHeaders } from './config';
import { chunkCountOf } from './validation';
import type { MediaItem, MediaKind, MediaReference, UploadRecord, UploadRequest } from '../types';

// 内存桩：真实项目里这一层换成 fetch 封装即可，页面与组件不感知。
// 每次调用都计数，测试据计数证明「未发出上传请求」。

export interface MediaListQuery {
  keyword?: string;
  mimeType?: string;
}

export interface DeleteOutcome {
  ok: boolean;
  references: MediaReference[];
}

const SEED: MediaItem[] = [
  { id: 'm-1001', fileName: 'exhibition-hall.png', mimeType: 'image/png', width: 1600, height: 900, sizeBytes: 734003, altText: '展厅全景', swatch: '#2f6fed', createdAt: '2026-11-02', refCount: 0 },
  { id: 'm-1002', fileName: 'lobby-banner.jpg', mimeType: 'image/jpeg', width: 1920, height: 1080, sizeBytes: 1200000, altText: '前台大厅横幅', swatch: '#e0793a', createdAt: '2026-11-03', refCount: 0 },
  { id: 'm-1003', fileName: 'logo-mark.webp', mimeType: 'image/webp', width: 512, height: 512, sizeBytes: 88000, altText: '平台标识', swatch: '#3aa17e', createdAt: '2026-11-04', refCount: 0 },
  { id: 'm-1004', fileName: 'meeting-room-a.jpg', mimeType: 'image/jpeg', width: 1200, height: 800, sizeBytes: 512000, altText: '会议室 A', swatch: '#7a5af8', createdAt: '2026-11-05', refCount: 0 },
  { id: 'm-1005', fileName: 'event-stage.png', mimeType: 'image/png', width: 1440, height: 960, sizeBytes: 960000, altText: '活动现场舞台', swatch: '#d6455d', createdAt: '2026-11-06', refCount: 0 },
  { id: 'm-1006', fileName: 'membership-card.webp', mimeType: 'image/webp', width: 800, height: 500, sizeBytes: 240000, altText: '会员卡样张', swatch: '#2aa4c6', createdAt: '2026-11-08', refCount: 0 },
  { id: 'm-1007', fileName: 'campus-night.jpg', mimeType: 'image/jpeg', width: 2000, height: 1125, sizeBytes: 1500000, altText: '园区夜景', swatch: '#4c5a8a', createdAt: '2026-11-09', refCount: 0 },
  { id: 'm-1008', fileName: 'poster-q4.png', mimeType: 'image/png', width: 1080, height: 1620, sizeBytes: 1100000, altText: '第四季度海报', swatch: '#8a6d3b', createdAt: '2026-11-11', refCount: 0 },
];

const REFERENCES: Record<string, MediaReference[]> = {
  'm-1001': [
    { pageId: 'page-about', pageName: '关于我们', pagePath: '/about' },
    { pageId: 'page-event-1123', pageName: '活动详情-1123', pagePath: '/events/1123' },
    { pageId: 'page-careers', pageName: '招聘页', pagePath: '/careers' },
  ],
  'm-1002': [{ pageId: 'page-home', pageName: '首页轮播', pagePath: '/' }],
  'm-1005': [
    { pageId: 'page-event-1123', pageName: '活动详情-1123', pagePath: '/events/1123' },
    { pageId: 'page-gallery', pageName: '往期活动图集', pagePath: '/gallery' },
  ],
  'm-1008': [{ pageId: 'page-join', pageName: '入会申请', pagePath: '/join' }],
};

interface MockState {
  media: MediaItem[];
  uploads: UploadRecord[];
  uploadRequestCount: number;
  deleteRequestCount: number;
  blockedDeleteCount: number;
  failedUploadCount: number;
  failNextUpload: boolean;
  latencyMs: number;
  lastRequestHeaders: Record<string, string>;
  nextId: number;
}

function initialState(): MockState {
  return {
    media: SEED.map((item) => ({ ...item })),
    uploads: [],
    uploadRequestCount: 0,
    deleteRequestCount: 0,
    blockedDeleteCount: 0,
    failedUploadCount: 0,
    failNextUpload: false,
    latencyMs: 20,
    lastRequestHeaders: {},
    nextId: 2001,
  };
}

const state: MockState = initialState();

export function resetMockApi(): void {
  Object.assign(state, initialState());
}

export function setMockLatency(ms: number): void {
  state.latencyMs = ms;
}

export function failNextUpload(): void {
  state.failNextUpload = true;
}

export function getUploadRequestCount(): number {
  return state.uploadRequestCount;
}

export function getDeleteRequestCount(): number {
  return state.deleteRequestCount;
}

export function getBlockedDeleteCount(): number {
  return state.blockedDeleteCount;
}

export function getFailedUploadCount(): number {
  return state.failedUploadCount;
}

export function getUploadRecords(): UploadRecord[] {
  return state.uploads.map((record) => ({ ...record, crop: { ...record.crop } }));
}

export function getLastRequestHeaders(): Record<string, string> {
  return { ...state.lastRequestHeaders };
}

export function referencesOf(mediaId: string): MediaReference[] {
  return (REFERENCES[mediaId] ?? []).map((ref) => ({ ...ref }));
}

function refCountOf(mediaId: string): number {
  return referencesOf(mediaId).length;
}

function wait(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, state.latencyMs);
  });
}

export async function fetchMediaList(query: MediaListQuery = {}): Promise<MediaItem[]> {
  await wait();
  const keyword = (query.keyword ?? '').trim().toLowerCase();
  const mimeType = query.mimeType ?? 'all';
  return state.media
    .filter((item) => (keyword ? item.fileName.toLowerCase().includes(keyword) : true))
    .filter((item) => (mimeType === 'all' ? true : item.mimeType === mimeType))
    .map((item) => ({ ...item, refCount: refCountOf(item.id) }));
}

export async function fetchMediaReferences(mediaId: string): Promise<MediaReference[]> {
  await wait();
  return referencesOf(mediaId);
}

export async function uploadMedia(request: UploadRequest): Promise<MediaItem> {
  state.uploadRequestCount += 1;
  state.lastRequestHeaders = apiAuthHeaders();
  await wait();
  if (state.failNextUpload) {
    state.failNextUpload = false;
    state.failedUploadCount += 1;
    throw new Error('分片上传失败：连接中断（模拟）');
  }
  const id = `m-${state.nextId}`;
  state.nextId += 1;
  const item: MediaItem = {
    id,
    fileName: request.file.name,
    mimeType: request.file.type as MediaKind,
    width: 1600,
    height: 900,
    sizeBytes: request.file.size,
    altText: request.altText,
    swatch: '#2f6fed',
    createdAt: '2026-12-04',
    refCount: 0,
  };
  state.media = [item, ...state.media];
  state.uploads.push({
    fileName: request.file.name,
    mimeType: request.file.type,
    sizeBytes: request.file.size,
    altText: request.altText,
    crop: { ...request.crop },
    chunkCount: chunkCountOf(request.file.size),
  });
  return { ...item };
}

export async function deleteMedia(mediaId: string): Promise<DeleteOutcome> {
  state.deleteRequestCount += 1;
  await wait();
  const references = referencesOf(mediaId);
  if (references.length > 0) {
    state.blockedDeleteCount += 1;
    return { ok: false, references };
  }
  state.media = state.media.filter((item) => item.id !== mediaId);
  return { ok: true, references: [] };
}
