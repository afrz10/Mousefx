import type {
  DetectedHardwareDevice,
  RgbConfiguration,
  RgbEffectMode,
  RgbPreset,
} from '../../types/mousefx';
import { gm333Driver, type HardwareCommandResult } from '../device/GM333Driver';

export const DEFAULT_RGB_CONFIG: RgbConfiguration = {
  mode: 'static',
  hex: '#3B82F6',
  r: 59,
  g: 130,
  b: 246,
  brightness: 82,
  speed: 5,
  direction: 'forward',
  intensity: 80,
};

export const RGB_COLOR_PRESETS: Array<{ name: string; hex: string; r: number; g: number; b: number }> = [
  { name: 'Steel Blue', hex: '#3B82F6', r: 59, g: 130, b: 246 },
  { name: 'Ice Cyan', hex: '#06B6D4', r: 6, g: 182, b: 212 },
  { name: 'Pure White', hex: '#E4E4E7', r: 228, g: 228, b: 231 },
  { name: 'Forest Green', hex: '#10B981', r: 16, g: 185, b: 129 },
  { name: 'Warm Amber', hex: '#F59E0B', r: 245, g: 158, b: 11 },
  { name: 'Signal Red', hex: '#EF4444', r: 239, g: 68, b: 68 },
  { name: 'Slate Indigo', hex: '#6366F1', r: 99, g: 102, b: 241 },
  { name: 'Graphite Dim', hex: '#71717A', r: 113, g: 113, b: 122 },
];

export const RGB_EFFECT_MODES: Array<{ id: RgbEffectMode; label: string; description: string }> = [
  { id: 'static', label: 'Static', description: 'Solid steady lighting across all zones' },
  { id: 'breathing', label: 'Breathing', description: 'Smooth rhythmic fade in and out' },
  { id: 'rainbow', label: 'Rainbow', description: 'Full-spectrum synchronized color cycle' },
  { id: 'wave', label: 'Wave', description: 'Multi-zone travelling spectrum sweep' },
  { id: 'reverse', label: 'Reverse', description: 'Reverse directional sweep around chosen hue' },
  { id: 'breeze', label: 'Breeze', description: 'Soft ambient drift with subtle hue modulation' },
];

export const INITIAL_RGB_PRESETS: RgbPreset[] = [
  {
    id: 'rgb-preset-default',
    name: 'Studio Steel',
    isBuiltIn: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    config: { ...DEFAULT_RGB_CONFIG },
  },
  {
    id: 'rgb-preset-tactical',
    name: 'Amber Breathe',
    isBuiltIn: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    config: {
      mode: 'breathing',
      hex: '#F59E0B',
      r: 245,
      g: 158,
      b: 11,
      brightness: 70,
      speed: 3,
      direction: 'forward',
      intensity: 75,
    },
  },
  {
    id: 'rgb-preset-breeze',
    name: 'Arctic Breeze',
    isBuiltIn: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    config: {
      mode: 'breeze',
      hex: '#06B6D4',
      r: 6,
      g: 182,
      b: 212,
      brightness: 78,
      speed: 4,
      direction: 'forward',
      intensity: 65,
    },
  },
];

export function isHardwareRgbControlAvailable(
  targetDevice: DetectedHardwareDevice | null
): boolean {
  return Boolean(targetDevice?.isTargetDevice);
}

export function applyRgbConfiguration(
  config: RgbConfiguration,
  targetDevice: DetectedHardwareDevice | null
): HardwareCommandResult {
  return gm333Driver.applyRgbPreviewNote(config, targetDevice);
}
