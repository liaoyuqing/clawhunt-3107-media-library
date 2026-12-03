// 进度源可注入：生产用定时器驱动，测试用手动推进，避免依赖真实时间。

export interface ProgressDriver {
  run(onProgress: (percent: number) => void): Promise<void>;
}

export interface ManualProgressDriver extends ProgressDriver {
  advance(percent: number): void;
  finish(): void;
}

export function createTimerProgressDriver(stepCount: number, stepMs: number): ProgressDriver {
  const steps = Math.max(1, stepCount);
  return {
    run(onProgress) {
      return new Promise<void>((resolve) => {
        let done = 0;
        onProgress(0);
        const timer = setInterval(() => {
          done += 1;
          onProgress(Math.min(100, Math.round((done / steps) * 100)));
          if (done >= steps) {
            clearInterval(timer);
            resolve();
          }
        }, stepMs);
      });
    },
  };
}

export function createManualProgressDriver(): ManualProgressDriver {
  let report: ((percent: number) => void) | null = null;
  let settle: (() => void) | null = null;
  return {
    run(onProgress) {
      report = onProgress;
      onProgress(0);
      return new Promise<void>((resolve) => {
        settle = resolve;
      });
    },
    advance(percent) {
      report?.(percent);
    },
    finish() {
      report?.(100);
      const done = settle;
      settle = null;
      report = null;
      done?.();
    },
  };
}

export function readProgressStepMs(): number {
  const parsed = Number(import.meta.env.VITE_UPLOAD_STEP_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 350;
}
