import type { DpiStageConfig } from '../../types/mousefx';
import {
  GM333_DEFAULT_STAGE_COLORS,
  GM333_PUBLISHED_DPI_STAGES,
} from '../device/DeviceProtocol';

export const MIN_DPI = 200;
export const MAX_DPI = 12800;
export const DPI_STEP = 100;

export function createPublishedDpiStages(): DpiStageConfig[] {
  return GM333_PUBLISHED_DPI_STAGES.map((dpi, idx) => ({
    stage: idx + 1,
    dpi,
    enabled: true,
    colorHex: GM333_DEFAULT_STAGE_COLORS[idx] || '#3B82F6',
  }));
}

export function clampDpiValue(value: number): number {
  if (!Number.isFinite(value)) return GM333_PUBLISHED_DPI_STAGES[0];
  const rounded = Math.round(value / DPI_STEP) * DPI_STEP;
  return Math.max(MIN_DPI, Math.min(MAX_DPI, rounded));
}

export function cloneDpiStages(stages: DpiStageConfig[]): DpiStageConfig[] {
  return stages.map((s) => ({ ...s }));
}

export function canToggleDpiStage(
  stages: DpiStageConfig[],
  stageIndex: number,
  activeStageIndex: number
): { allowed: boolean; reason?: string } {
  const target = stages[stageIndex];
  if (!target) return { allowed: false, reason: 'Invalid DPI stage.' };
  if (!target.enabled) return { allowed: true };

  const enabledCount = stages.filter((s) => s.enabled).length;
  if (enabledCount <= 1) {
    return {
      allowed: false,
      reason: 'At least one DPI stage must remain enabled.',
    };
  }
  if (stageIndex === activeStageIndex) {
    return {
      allowed: false,
      reason: 'Switch the active DPI stage before disabling this stage.',
    };
  }
  return { allowed: true };
}
