import type {
  MouseProfile,
  ProfileCategory,
} from '../../types/mousefx';
import {
  ANT_ESPORTS_GM333_SPEC,
  TARGET_PID_HEX,
  TARGET_VID_HEX,
} from '../device/DeviceProtocol';
import {
  cloneMappings,
  DEFAULT_BUTTON_MAPPINGS,
} from '../buttons/ButtonManager';
import {
  clampDpiValue,
  cloneDpiStages,
  createPublishedDpiStages,
} from '../dpi/DPIManager';
import { DEFAULT_RGB_CONFIG } from '../rgb/RGBController';

export const PROFILE_CATEGORIES: ProfileCategory[] = [
  'Default',
  'Gaming',
  'Productivity',
  'Precision',
  'Custom',
];

export const INITIAL_PROFILES: MouseProfile[] = [
  {
    id: 'profile-default',
    name: 'Default',
    category: 'Default',
    description: 'Published GM333 baseline with 6 DPI stages (1000–12800 DPI) and steady steel-blue preview.',
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    targetVidHex: TARGET_VID_HEX,
    targetPidHex: TARGET_PID_HEX,
    dpiStages: createPublishedDpiStages(),
    activeDpiStageIndex: 1, // 1600 DPI
    publishedPollingRateHz: ANT_ESPORTS_GM333_SPEC.pollingRateHzPublished,
    rgb: { ...DEFAULT_RGB_CONFIG },
    buttonMappings: cloneMappings(DEFAULT_BUTTON_MAPPINGS),
    isBuiltInDefault: true,
  },
  {
    id: 'profile-gaming',
    name: 'Gaming',
    category: 'Gaming',
    description: 'High-visibility cyan breeze preview and balanced FPS/MOBA DPI blueprint.',
    createdAt: '2026-12-01T08:05:00.000Z',
    updatedAt: '2026-12-01T08:05:00.000Z',
    targetVidHex: TARGET_VID_HEX,
    targetPidHex: TARGET_PID_HEX,
    dpiStages: [
      { stage: 1, dpi: 800, enabled: true, colorHex: '#EF4444' },
      { stage: 2, dpi: 1600, enabled: true, colorHex: '#06B6D4' },
      { stage: 3, dpi: 3200, enabled: true, colorHex: '#10B981' },
      { stage: 4, dpi: 6400, enabled: false, colorHex: '#F59E0B' },
      { stage: 5, dpi: 9600, enabled: false, colorHex: '#E4E4E7' },
      { stage: 6, dpi: 12800, enabled: false, colorHex: '#3B82F6' },
    ],
    activeDpiStageIndex: 0, // 800 DPI
    publishedPollingRateHz: ANT_ESPORTS_GM333_SPEC.pollingRateHzPublished,
    rgb: {
      mode: 'breeze',
      hex: '#06B6D4',
      r: 6,
      g: 182,
      b: 212,
      brightness: 88,
      speed: 5,
      direction: 'forward',
      intensity: 75,
    },
    buttonMappings: cloneMappings(DEFAULT_BUTTON_MAPPINGS),
    isBuiltInDefault: true,
  },
  {
    id: 'profile-productivity',
    name: 'Productivity',
    category: 'Productivity',
    description: 'Subtle low-distraction lighting with desktop shortcuts mapped to extra keys.',
    createdAt: '2026-12-01T08:10:00.000Z',
    updatedAt: '2026-12-01T08:10:00.000Z',
    targetVidHex: TARGET_VID_HEX,
    targetPidHex: TARGET_PID_HEX,
    dpiStages: createPublishedDpiStages(),
    activeDpiStageIndex: 1, // 1600 DPI
    publishedPollingRateHz: ANT_ESPORTS_GM333_SPEC.pollingRateHzPublished,
    rgb: {
      mode: 'static',
      hex: '#E4E4E7',
      r: 228,
      g: 228,
      b: 231,
      brightness: 45,
      speed: 2,
      direction: 'forward',
      intensity: 50,
    },
    buttonMappings: DEFAULT_BUTTON_MAPPINGS.map((m) => {
      if (m.keyId === 'fire') {
        return {
          ...m,
          actionType: 'shortcut',
          customValue: 'Ctrl+C',
          assignedAction: 'Shortcut: Ctrl+C',
        };
      }
      if (m.keyId === 'rgb_cycle') {
        return {
          ...m,
          actionType: 'multimedia',
          customValue: 'Play / Pause',
          assignedAction: 'Media: Play / Pause',
        };
      }
      return { ...m };
    }),
    isBuiltInDefault: true,
  },
  {
    id: 'profile-precision',
    name: 'Precision',
    category: 'Precision',
    description: 'Fine control DPI stages for CAD, photo editing, and accurate cursor positioning.',
    createdAt: '2026-12-01T08:15:00.000Z',
    updatedAt: '2026-12-01T08:15:00.000Z',
    targetVidHex: TARGET_VID_HEX,
    targetPidHex: TARGET_PID_HEX,
    dpiStages: [
      { stage: 1, dpi: 400, enabled: true, colorHex: '#F59E0B' },
      { stage: 2, dpi: 800, enabled: true, colorHex: '#10B981' },
      { stage: 3, dpi: 1200, enabled: true, colorHex: '#3B82F6' },
      { stage: 4, dpi: 1600, enabled: true, colorHex: '#06B6D4' },
      { stage: 5, dpi: 2400, enabled: false, colorHex: '#E4E4E7' },
      { stage: 6, dpi: 3200, enabled: false, colorHex: '#EF4444' },
    ],
    activeDpiStageIndex: 1,
    publishedPollingRateHz: ANT_ESPORTS_GM333_SPEC.pollingRateHzPublished,
    rgb: {
      mode: 'breathing',
      hex: '#F59E0B',
      r: 245,
      g: 158,
      b: 11,
      brightness: 55,
      speed: 2,
      direction: 'forward',
      intensity: 60,
    },
    buttonMappings: cloneMappings(DEFAULT_BUTTON_MAPPINGS),
    isBuiltInDefault: true,
  },
];

export function createNewProfile(
  name: string,
  category: ProfileCategory = 'Custom',
  description = 'Custom local GM333 configuration profile.'
): MouseProfile {
  const now = new Date().toISOString();
  return {
    id: `profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Custom Profile',
    category,
    description: description.trim(),
    createdAt: now,
    updatedAt: now,
    targetVidHex: TARGET_VID_HEX,
    targetPidHex: TARGET_PID_HEX,
    dpiStages: createPublishedDpiStages(),
    activeDpiStageIndex: 1,
    publishedPollingRateHz: ANT_ESPORTS_GM333_SPEC.pollingRateHzPublished,
    rgb: { ...DEFAULT_RGB_CONFIG },
    buttonMappings: cloneMappings(DEFAULT_BUTTON_MAPPINGS),
  };
}

export function duplicateProfile(source: MouseProfile): MouseProfile {
  const now = new Date().toISOString();
  return {
    ...source,
    id: `profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${source.name} (Copy)`,
    category: source.isBuiltInDefault ? 'Custom' : source.category,
    createdAt: now,
    updatedAt: now,
    dpiStages: cloneDpiStages(source.dpiStages),
    rgb: { ...source.rgb },
    buttonMappings: cloneMappings(source.buttonMappings),
    isBuiltInDefault: false,
  };
}

export function validateAndNormalizeProfile(raw: unknown): {
  profile: MouseProfile | null;
  error?: string;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { profile: null, error: 'Profile file must contain a JSON object.' };
  }

  const obj = raw as Record<string, unknown>;
  if (typeof obj.name !== 'string' || obj.name.trim().length === 0) {
    return { profile: null, error: 'Profile is missing a valid "name" field.' };
  }

  const now = new Date().toISOString();
  const baseStages = createPublishedDpiStages();
  let dpiStages = baseStages;

  if (Array.isArray(obj.dpiStages) && obj.dpiStages.length > 0) {
    dpiStages = obj.dpiStages.slice(0, 6).map((item, idx) => {
      if (typeof item === 'number') {
        return {
          ...baseStages[idx],
          stage: idx + 1,
          dpi: clampDpiValue(item),
          enabled: true,
        };
      }
      if (item && typeof item === 'object') {
        const s = item as Record<string, unknown>;
        return {
          stage: idx + 1,
          dpi: clampDpiValue(Number(s.dpi ?? baseStages[idx]?.dpi ?? 1600)),
          enabled: typeof s.enabled === 'boolean' ? s.enabled : true,
          colorHex:
            typeof s.colorHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.colorHex)
              ? s.colorHex.toUpperCase()
              : baseStages[idx]?.colorHex || '#3B82F6',
        };
      }
      return baseStages[idx] || { stage: idx + 1, dpi: 1600, enabled: true, colorHex: '#3B82F6' };
    });
    if (!dpiStages.some((s) => s.enabled)) {
      dpiStages[0].enabled = true;
    }
  }

  const rawRgb = obj.rgb && typeof obj.rgb === 'object' ? (obj.rgb as Record<string, unknown>) : {};
  const validModes = new Set(['static', 'breathing', 'rainbow', 'wave', 'reverse', 'breeze']);
  const mode = typeof rawRgb.mode === 'string' && validModes.has(rawRgb.mode)
    ? (rawRgb.mode as MouseProfile['rgb']['mode'])
    : DEFAULT_RGB_CONFIG.mode;

  const category: ProfileCategory =
    typeof obj.category === 'string' && PROFILE_CATEGORIES.includes(obj.category as ProfileCategory)
      ? (obj.category as ProfileCategory)
      : 'Custom';

  const activeIdx =
    typeof obj.activeDpiStageIndex === 'number' &&
    obj.activeDpiStageIndex >= 0 &&
    obj.activeDpiStageIndex < dpiStages.length
      ? Math.floor(obj.activeDpiStageIndex)
      : 0;

  let buttonMappings = cloneMappings(DEFAULT_BUTTON_MAPPINGS);
  if (Array.isArray(obj.buttonMappings) && obj.buttonMappings.length === 8) {
    buttonMappings = obj.buttonMappings.map((b, idx) => {
      const def = DEFAULT_BUTTON_MAPPINGS[idx];
      if (!b || typeof b !== 'object') return { ...def };
      const rec = b as Record<string, unknown>;
      return {
        ...def,
        actionType:
          typeof rec.actionType === 'string'
            ? (rec.actionType as MouseProfile['buttonMappings'][number]['actionType'])
            : def.actionType,
        customValue: typeof rec.customValue === 'string' ? rec.customValue.slice(0, 64) : undefined,
        assignedAction:
          typeof rec.assignedAction === 'string' ? rec.assignedAction.slice(0, 64) : def.assignedAction,
        isHardwareWriteSupported: false,
      };
    });
    if (!buttonMappings.some((m) => m.actionType === 'left_click')) {
      buttonMappings[0].actionType = 'left_click';
      buttonMappings[0].assignedAction = 'Left Click';
    }
  }

  return {
    profile: {
      id: `profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${obj.name.trim().slice(0, 60)} (Imported)`,
      category,
      description:
        typeof obj.description === 'string'
          ? obj.description.slice(0, 200)
          : 'Imported profile configuration.',
      createdAt: now,
      updatedAt: now,
      targetVidHex: TARGET_VID_HEX,
      targetPidHex: TARGET_PID_HEX,
      dpiStages,
      activeDpiStageIndex: dpiStages[activeIdx]?.enabled
        ? activeIdx
        : Math.max(0, dpiStages.findIndex((s) => s.enabled)),
      publishedPollingRateHz: ANT_ESPORTS_GM333_SPEC.pollingRateHzPublished,
      rgb: {
        mode,
        hex:
          typeof rawRgb.hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(rawRgb.hex)
            ? rawRgb.hex.toUpperCase()
            : DEFAULT_RGB_CONFIG.hex,
        r: Number.isFinite(Number(rawRgb.r)) ? Math.max(0, Math.min(255, Math.round(Number(rawRgb.r)))) : DEFAULT_RGB_CONFIG.r,
        g: Number.isFinite(Number(rawRgb.g)) ? Math.max(0, Math.min(255, Math.round(Number(rawRgb.g)))) : DEFAULT_RGB_CONFIG.g,
        b: Number.isFinite(Number(rawRgb.b)) ? Math.max(0, Math.min(255, Math.round(Number(rawRgb.b)))) : DEFAULT_RGB_CONFIG.b,
        brightness: Number.isFinite(Number(rawRgb.brightness))
          ? Math.max(0, Math.min(100, Math.round(Number(rawRgb.brightness))))
          : DEFAULT_RGB_CONFIG.brightness,
        speed: Number.isFinite(Number(rawRgb.speed))
          ? Math.max(1, Math.min(10, Math.round(Number(rawRgb.speed))))
          : DEFAULT_RGB_CONFIG.speed,
        direction: rawRgb.direction === 'reverse' ? 'reverse' : 'forward',
        intensity: Number.isFinite(Number(rawRgb.intensity))
          ? Math.max(0, Math.min(100, Math.round(Number(rawRgb.intensity))))
          : DEFAULT_RGB_CONFIG.intensity,
      },
      buttonMappings,
      isBuiltInDefault: false,
    },
  };
}
