import {
  AppSettings,
  ButtonMapping,
  ClickLabSessionMetrics,
  MouseProfile,
  RgbConfiguration,
} from '../types/mousefx';
import { TARGET_PID_HEX, TARGET_VID_HEX } from './deviceCompatibility';

export const STORAGE_KEYS = {
  PROFILES: 'mousefx_profiles_v1',
  ACTIVE_PROFILE_ID: 'mousefx_active_profile_id_v1',
  SETTINGS: 'mousefx_settings_v1',
  RGB_DRAFT: 'mousefx_rgb_draft_v1',
} as const;

export const DEFAULT_BUTTON_MAPPINGS: ButtonMapping[] = [
  {
    buttonIndex: 1,
    physicalLabel: 'Button 1 (Left Click)',
    assignedAction: 'Primary Click (Mandatory)',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 2,
    physicalLabel: 'Button 2 (Right Click)',
    assignedAction: 'Secondary Context Click',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 3,
    physicalLabel: 'Button 3 (Middle / Wheel Click)',
    assignedAction: 'Middle Click / Auto-Scroll',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 4,
    physicalLabel: 'Button 4 (Side Back / XButton1)',
    assignedAction: 'Browser Back',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 5,
    physicalLabel: 'Button 5 (Side Forward / XButton2)',
    assignedAction: 'Browser Forward',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 6,
    physicalLabel: 'Button 6 (Top DPI Cycle)',
    assignedAction: 'Hardware DPI Loop (Onboard)',
    isHardwareWriteSupported: false,
  },
];

export const DEFAULT_RGB_CONFIG: RgbConfiguration = {
  mode: 'static',
  hex: '#38BDF8',
  r: 56,
  g: 189,
  b: 248,
  brightness: 85,
  speed: 5,
};

export const INITIAL_PROFILES: MouseProfile[] = [
  {
    id: 'profile-gm333-standard',
    name: 'GM333 Competitive Baseline',
    description: 'Low-distraction static cyan lighting profile with balanced 800/1600/3200 DPI stages.',
    createdAt: '2026-11-29T08:00:00.000Z',
    updatedAt: '2026-11-29T08:00:00.000Z',
    targetVidHex: TARGET_VID_HEX,
    targetPidHex: TARGET_PID_HEX,
    dpiStages: [800, 1200, 1600, 2400, 3200, 4800],
    activeDpiStageIndex: 1,
    pollingRateHz: 1000,
    rgb: {
      mode: 'static',
      hex: '#38BDF8',
      r: 56,
      g: 189,
      b: 248,
      brightness: 80,
      speed: 4,
    },
    buttonMappings: DEFAULT_BUTTON_MAPPINGS,
    isBuiltInDefault: true,
  },
  {
    id: 'profile-gm333-tactical-amber',
    name: 'Tactical Warm Breathing',
    description: 'High-contrast amber breathing preview profile for late-night desktop sessions.',
    createdAt: '2026-11-29T08:30:00.000Z',
    updatedAt: '2026-11-29T08:30:00.000Z',
    targetVidHex: TARGET_VID_HEX,
    targetPidHex: TARGET_PID_HEX,
    dpiStages: [400, 800, 1600, 3200],
    activeDpiStageIndex: 1,
    pollingRateHz: 500,
    rgb: {
      mode: 'breathing',
      hex: '#F59E0B',
      r: 245,
      g: 158,
      b: 11,
      brightness: 70,
      speed: 3,
    },
    buttonMappings: DEFAULT_BUTTON_MAPPINGS,
  },
  {
    id: 'profile-gm333-spectrum-wave',
    name: 'Chroma Wave Showcase',
    description: 'Full multi-zone dynamic wave simulation across scroll wheel, logo, and underglow.',
    createdAt: '2026-11-29T09:00:00.000Z',
    updatedAt: '2026-11-29T09:00:00.000Z',
    targetVidHex: TARGET_VID_HEX,
    targetPidHex: TARGET_PID_HEX,
    dpiStages: [800, 1600, 2400, 3600, 6400, 12800],
    activeDpiStageIndex: 2,
    pollingRateHz: 1000,
    rgb: {
      mode: 'wave',
      hex: '#10B981',
      r: 16,
      g: 185,
      b: 129,
      brightness: 95,
      speed: 6,
    },
    buttonMappings: DEFAULT_BUTTON_MAPPINGS,
  },
];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  startupModule: 'dashboard',
  autoScanOnLaunch: true,
  launchAtWindowsLogin: false,
  startMinimizedToTray: false,
  doubleClickFaultThresholdMs: 45,
  confirmProfileDeletion: true,
  strictHardwareWriteLock: true,
};

export const INITIAL_CLICK_LAB_METRICS: ClickLabSessionMetrics = {
  leftClicks: 0,
  rightClicks: 0,
  middleClicks: 0,
  backButtonClicks: 0,
  forwardButtonClicks: 0,
  scrollUpTicks: 0,
  scrollDownTicks: 0,
  scrollLeftTicks: 0,
  scrollRightTicks: 0,
  totalDistancePx: 0,
  peakVelocityPxPerSec: 0,
  estimatedPollingHz: 0,
  fastestDoubleClickMs: null,
  potentialDoubleClickFaults: 0,
  lastButtonEventLabel: 'None recorded yet',
  lastEventTimestamp: null,
};

export function loadProfiles(): MouseProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROFILES);
    if (!raw) return INITIAL_PROFILES;
    const parsed = JSON.parse(raw) as MouseProfile[];
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_PROFILES;
    return parsed;
  } catch {
    return INITIAL_PROFILES;
  }
}

export function saveProfiles(profiles: MouseProfile[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(profiles));
    syncToHostDisk({ profiles });
  } catch {
    // Handle storage quota safely
  }
}

export function loadActiveProfileId(profiles: MouseProfile[]): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACTIVE_PROFILE_ID);
    if (raw && profiles.some((p) => p.id === raw)) {
      return raw;
    }
  } catch {
    // fallback
  }
  return profiles[0]?.id || INITIAL_PROFILES[0].id;
}

export function saveActiveProfileId(profileId: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_PROFILE_ID, profileId);
    syncToHostDisk({ activeProfileId: profileId });
  } catch {
    // ignore
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_APP_SETTINGS;
    return { ...DEFAULT_APP_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    syncToHostDisk({ settings });
  } catch {
    // ignore
  }
}

export function getLocalStorageBreakdown(): {
  totalBytes: number;
  profilesBytes: number;
  settingsBytes: number;
  profileCount: number;
  storageLocationDescription: string;
} {
  let profilesBytes = 0;
  let settingsBytes = 0;

  try {
    const p = localStorage.getItem(STORAGE_KEYS.PROFILES) || '';
    const s = localStorage.getItem(STORAGE_KEYS.SETTINGS) || '';
    profilesBytes = new Blob([p]).size;
    settingsBytes = new Blob([s]).size;
  } catch {
    // fallback
  }

  const isElectron =
    typeof window !== 'undefined' && Boolean(window.mousefxIPC?.isElectron);

  return {
    totalBytes: profilesBytes + settingsBytes,
    profilesBytes,
    settingsBytes,
    profileCount: loadProfiles().length,
    storageLocationDescription: isElectron
      ? '%APPDATA%\\MOUSEFX\\mousefx-config.json + Renderer LocalStorage Cache'
      : 'Local Host Disk (./data/mousefx-config.json) + Browser LocalStorage',
  };
}

export function resetAllStorageToDefaults(): {
  profiles: MouseProfile[];
  activeProfileId: string;
  settings: AppSettings;
} {
  try {
    localStorage.removeItem(STORAGE_KEYS.PROFILES);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_PROFILE_ID);
    localStorage.removeItem(STORAGE_KEYS.SETTINGS);
    localStorage.removeItem(STORAGE_KEYS.RGB_DRAFT);
  } catch {
    // ignore
  }
  const profiles = INITIAL_PROFILES;
  const activeProfileId = INITIAL_PROFILES[0].id;
  const settings = DEFAULT_APP_SETTINGS;
  saveProfiles(profiles);
  saveActiveProfileId(activeProfileId);
  saveSettings(settings);
  return { profiles, activeProfileId, settings };
}

function syncToHostDisk(partialPayload: Record<string, unknown>): void {
  if (typeof window !== 'undefined' && window.mousefxIPC?.savePersistedData) {
    window.mousefxIPC.savePersistedData(partialPayload).catch(() => {});
    return;
  }

  fetch('/api/storage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(partialPayload),
  }).catch(() => {});
}
