import { Button, Input } from 'tdesign-react';
import type { CropPresetId, CropRect, CropState } from '../types';

export interface CropPreset {
  id: CropPresetId;
  label: string;
  ratio: number | null;
}

// 裁剪框所在画框的宽高比（3:2），百分比坐标都基于这个画框换算。
export const FRAME_ASPECT = 1.5;

export const CROP_PRESETS: CropPreset[] = [
  { id: '16:9', label: '16:9 横幅', ratio: 16 / 9 },
  { id: '4:3', label: '4:3 卡片', ratio: 4 / 3 },
  { id: '1:1', label: '1:1 标识', ratio: 1 },
  { id: '2:3', label: '2:3 海报', ratio: 2 / 3 },
  { id: 'free', label: '自由比例', ratio: null },
];

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function ratioFromRect(rect: CropRect, frameAspect = FRAME_ASPECT): number {
  if (rect.height <= 0) return 0;
  return round2((rect.width / rect.height) * frameAspect);
}

export function rectForRatio(ratio: number, frameAspect = FRAME_ASPECT): CropRect {
  const safe = ratio > 0 ? ratio : frameAspect;
  let width = 100;
  let height = 100;
  if (safe >= frameAspect) {
    height = round2((frameAspect / safe) * 100);
  } else {
    width = round2((safe / frameAspect) * 100);
  }
  return { x: round2((100 - width) / 2), y: round2((100 - height) / 2), width, height };
}

export function createCropState(presetId: CropPresetId): CropState {
  const preset = CROP_PRESETS.find((item) => item.id === presetId) ?? CROP_PRESETS[0];
  const ratio = preset.ratio ?? FRAME_ASPECT;
  return { presetId: preset.id, ratio, rect: rectForRatio(ratio) };
}

export function describeCrop(state: CropState): string {
  const { rect } = state;
  return `${state.presetId} · 比例 ${state.ratio.toFixed(2)} · 起点 (${rect.x}%, ${rect.y}%) · 尺寸 ${rect.width}% × ${rect.height}%`;
}

interface CropPanelProps {
  value: CropState;
  onChange: (next: CropState) => void;
}

export default function CropPanel({ value, onChange }: CropPanelProps) {
  function selectPreset(presetId: CropPresetId) {
    onChange(createCropState(presetId));
  }

  function updateFreeRect(patch: Partial<CropRect>) {
    const rect: CropRect = { ...value.rect, ...patch };
    onChange({ ...value, rect, ratio: ratioFromRect(rect) });
  }

  return (
    <section className="crop-panel" data-testid="crop-panel">
      <h4 className="section-title">裁剪预设</h4>
      <div className="preset-row">
        {CROP_PRESETS.map((preset) => (
          <Button
            key={preset.id}
            data-testid={`preset-${preset.id}`}
            size="small"
            variant={value.presetId === preset.id ? 'base' : 'outline'}
            onClick={() => selectPreset(preset.id)}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="crop-body">
        <div className="crop-frame" data-testid="crop-frame">
          <div className="crop-frame__image" />
          <div
            className="crop-box"
            data-testid="crop-box"
            data-ratio={String(value.ratio)}
            data-preset={value.presetId}
            style={{
              left: `${value.rect.x}%`,
              top: `${value.rect.y}%`,
              width: `${value.rect.width}%`,
              height: `${value.rect.height}%`,
            }}
          />
        </div>
        <div className="crop-side">
          <p className="crop-desc" data-testid="crop-desc">{describeCrop(value)}</p>
          {value.presetId === 'free' ? (
            <div className="free-row">
              <Input
                label="宽度占比"
                data-testid="free-width"
                type="number"
                value={String(value.rect.width)}
                onChange={(next) => {
                  const parsed = Number(next);
                  if (Number.isFinite(parsed)) updateFreeRect({ width: Math.min(100, Math.max(10, parsed)) });
                }}
              />
              <Input
                label="高度占比"
                data-testid="free-height"
                type="number"
                value={String(value.rect.height)}
                onChange={(next) => {
                  const parsed = Number(next);
                  if (Number.isFinite(parsed)) updateFreeRect({ height: Math.min(100, Math.max(10, parsed)) });
                }}
              />
            </div>
          ) : null}
        </div>
      </div>
      <p className="crop-note">裁剪结果只作为参数提交给上传接口，前端不生成派生图。</p>
    </section>
  );
}
