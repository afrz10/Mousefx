import type {
  AppSettings,
  ButtonProfilePreset,
  ClickLabSessionMetrics,
  MouseProfile,
  PersistedAppData,
  RgbPreset,
} from '../../types/mousefx';
import { INITIAL_BUTTON_PRESETS } from '../buttons/ButtonManager';
import { isElectronBridgeAvailable } from '../device/UsbScanner';
import { INITIAL_RGB_PRESETS } from '../rgb/RGBController';
import { INITIAL_PROFILES } from '../profiles/ProfileManager';

export const STORAGE_KEYS = {
  PROFILES: 'mousefx_v2_profiles',
  ACTIVE_PROFILE_ID: 'mousefx_v2_active_profile_id',
  RGB_PRESETS: 'mousefx_v2_rgb_presets',
  CUSTOM_COLORS: 'mousefx_v2_custom_colors',
  BUTTON_PRESETS: 'mousefx_v2_button_presets',
  SETTINGS: 'mousefx_v2_settings',
} as const;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  accentColor: 'blue',
  reducedMotion: false,
  language: 'en',
  startupModule: 'overview',
  autoScanOnLaunch: true,
  autoWatchDevices: true,
  launchAtWindowsLogin: false,
  minimizeToTray: true,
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
  slowestClickIntervalMs: null,
  averageClickIntervalMs: null,
  clickIntervalSumMs: 0,
  clickIntervalCount: 0,
  potentialDoubleClickFaults: 0,
  sessionDurationMs: 0,
  lastButtonEventLabel: 'No events yet',
  lastEventTimestamp: null,
};

export const DEFAULT_CUSTOM_COLORS: string[] = [
  '#3B82F6',
  '#06B6D4',
  '#10B981',
  '#F59E0B',
];

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

async function syncDisk(payload: Partial<PersistedAppData>): Promise<{ ok: boolean; error?: string }> {
  if (isElectronBridgeAvailable() && window.mousefxIPC?.savePersistedData) {
    try {
      return await window.mousefxIPC.savePersistedData(payload as Record<string, unknown>);
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  // Optional dev bridge fallback; harmlessly ignored when offline/static
  try {
    const res = await fetch('/api/storage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) return { ok: true };
  } catch {
    // Offline localStorage mode
  }
  return { ok: true };
}

export interface HydratedStorageState {
  profiles: MouseProfile[];
  activeProfileId: string;
  rgbPresets: RgbPreset[];
  customColors: string[];
  buttonPresets: ButtonProfilePreset[];
  settings: AppSettings;
  storagePath: string;
  source: 'electron-disk' | 'host-bridge' | 'local-cache' | 'defaults';
  warning?: string;
}

export function loadInitialCacheState(): Omit<HydratedStorageState, 'source' | 'storagePath'> {
  const profiles = readLocalJson<MouseProfile[]>(STORAGE_KEYS.PROFILES, []);
  const validProfiles = Array.isArray(profiles) && profiles.length > 0 ? profiles : INITIAL_PROFILES;
  const rawActiveId = localStorage.getItem(STORAGE_KEYS.ACTIVE_PROFILE_ID) || '';
  const activeProfileId = validProfiles.some((p) => p.id === rawActiveId)
    ? rawActiveId
    : validProfiles[0].id;
  const rgbPresets = readLocalJson<RgbPreset[]>(STORAGE_KEYS.RGB_PRESETS, INITIAL_RGB_PRESETS);
  const customColors = readLocalJson<string[]>(STORAGE_KEYS.CUSTOM_COLORS, DEFAULT_CUSTOM_COLORS);
  const buttonPresets = readLocalJson<ButtonProfilePreset[]>(
    STORAGE_KEYS.BUTTON_PRESETS,
    INITIAL_BUTTON_PRESETS
  );
  const settings = {
    ...DEFAULT_APP_SETTINGS,
    ...readLocalJson<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, {}),
    theme: 'dark' as const,
  };

  return {
    profiles: validProfiles,
    activeProfileId,
    rgbPresets: Array.isArray(rgbPresets) && rgbPresets.length > 0 ? rgbPresets : INITIAL_RGB_PRESETS,
    customColors: Array.isArray(customColors) ? customColors : DEFAULT_CUSTOM_COLORS,
    buttonPresets:
      Array.isArray(buttonPresets) && buttonPresets.length > 0
        ? buttonPresets
        : INITIAL_BUTTON_PRESETS,
    settings,
  };
}

/**
 * Hydrates authoritative configuration from Electron disk storage (%APPDATA%\MOUSEFX\mousefx-config.json)
 * or dev host bridge, fixing the issue where persisted disk state was previously write-only.
 */
export async function hydrateFromDisk(): Promise<HydratedStorageState> {
  const cached = loadInitialCacheState();

  if (isElectronBridgeAvailable() && window.mousefxIPC?.loadPersistedData) {
    try {
      const result = await window.mousefxIPC.loadPersistedData();
      if (result.data && typeof result.data === 'object') {
        const d = result.data;
        const profiles =
          Array.isArray(d.profiles) && d.profiles.length > 0 ? d.profiles : cached.profiles;
        const activeProfileId =
          typeof d.activeProfileId === 'string' && profiles.some((p) => p.id === d.activeProfileId)
            ? d.activeProfileId
            : profiles[0].id;
        const rgbPresets =
          Array.isArray(d.rgbPresets) && d.rgbPresets.length > 0 ? d.rgbPresets : cached.rgbPresets;
        const customColors = Array.isArray(d.customColors) ? d.customColors : cached.customColors;
        const buttonPresets =
          Array.isArray(d.buttonPresets) && d.buttonPresets.length > 0
            ? d.buttonPresets
            : cached.buttonPresets;
        const settings: AppSettings = {
          ...DEFAULT_APP_SETTINGS,
          ...(d.settings || {}),
          theme: 'dark',
        };

        // Keep localStorage mirror warm
        writeLocalJson(STORAGE_KEYS.PROFILES, profiles);
        localStorage.setItem(STORAGE_KEYS.ACTIVE_PROFILE_ID, activeProfileId);
        writeLocalJson(STORAGE_KEYS.RGB_PRESETS, rgbPresets);
        writeLocalJson(STORAGE_KEYS.CUSTOM_COLORS, customColors);
        writeLocalJson(STORAGE_KEYS.BUTTON_PRESETS, buttonPresets);
        writeLocalJson(STORAGE_KEYS.SETTINGS, settings);

        return {
          profiles,
          activeProfileId,
          rgbPresets,
          customColors,
          buttonPresets,
          settings,
          storagePath: result.path,
          source: 'electron-disk',
          warning: result.error,
        };
      }
      return {
        ...cached,
        storagePath: result.path || '%APPDATA%\\MOUSEFX\\mousefx-config.json',
        source: result.exists ? 'local-cache' : 'defaults',
        warning: result.error,
      };
    } catch (err) {
      return {
        ...cached,
        storagePath: '%APPDATA%\\MOUSEFX\\mousefx-config.json',
        source: 'local-cache',
        warning: err instanceof Error ? err.message : String(err),
      };
    }
  }

  // Optional dev bridge check
  try {
    const res = await fetch('/api/storage');
    if (res.ok) {
      const json = (await res.json()) as { exists?: boolean; data?: PersistedAppData | null };
      if (json.exists && json.data) {
        const d = json.data;
        const profiles =
          Array.isArray(d.profiles) && d.profiles.length > 0 ? d.profiles : cached.profiles;
        const activeProfileId =
          typeof d.activeProfileId === 'string' && profiles.some((p) => p.id === d.activeProfileId)
            ? d.activeProfileId
            : profiles[0].id;
        return {
          profiles,
          activeProfileId,
          rgbPresets: Array.isArray(d.rgbPresets) && d.rgbPresets.length > 0 ? d.rgbPresets : cached.rgbPresets,
          customColors: Array.isArray(d.customColors) ? d.customColors : cached.customColors,
          buttonPresets:
            Array.isArray(d.buttonPresets) && d.buttonPresets.length > 0
              ? d.buttonPresets
              : cached.buttonPresets,
          settings: { ...DEFAULT_APP_SETTINGS, ...(d.settings || {}), theme: 'dark' },
          storagePath: './data/mousefx-config.json',
          source: 'host-bridge',
        };
      }
    }
  } catch {
    // Offline static preview
  }

  return {
    ...cached,
    storagePath: 'Browser localStorage (offline cache)',
    source: localStorage.getItem(STORAGE_KEYS.PROFILES) ? 'local-cache' : 'defaults',
  };
}

export function persistProfiles(profiles: MouseProfile[]): Promise<{ ok: boolean; error?: string }> {
  writeLocalJson(STORAGE_KEYS.PROFILES, profiles);
  return syncDisk({ profiles });
}

export function persistActiveProfileId(activeProfileId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_PROFILE_ID, activeProfileId);
  } catch {
    // ignore
  }
  return syncDisk({ activeProfileId });
}

export function persistRgbPresets(rgbPresets: RgbPreset[]): Promise<{ ok: boolean; error?: string }> {
  writeLocalJson(STORAGE_KEYS.RGB_PRESETS, rgbPresets);
  return syncDisk({ rgbPresets });
}

export function persistCustomColors(customColors: string[]): Promise<{ ok: boolean; error?: string }> {
  writeLocalJson(STORAGE_KEYS.CUSTOM_COLORS, customColors);
  return syncDisk({ customColors });
}

export function persistButtonPresets(
  buttonPresets: ButtonProfilePreset[]
): Promise<{ ok: boolean; error?: string }> {
  writeLocalJson(STORAGE_KEYS.BUTTON_PRESETS, buttonPresets);
  return syncDisk({ buttonPresets });
}

export function persistSettings(settings: AppSettings): Promise<{ ok: boolean; error?: string }> {
  writeLocalJson(STORAGE_KEYS.SETTINGS, settings);
  return syncDisk({ settings });
}

export function checkConfigIntegrity(state: {
  profiles: MouseProfile[];
  activeProfileId: string;
  settings: AppSettings;
}): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  if (!Array.isArray(state.profiles) || state.profiles.length === 0) {
    issues.push('No profiles loaded in memory.');
  }
  if (!state.profiles.some((p) => p.id === state.activeProfileId)) {
    issues.push('Active profile ID does not match any stored profile.');
  }
  for (const prof of state.profiles) {
    if (!prof.dpiStages || prof.dpiStages.length === 0) {
      issues.push(`Profile "${prof.name}" has no DPI stages defined.`);
    } else if (!prof.dpiStages.some((s) => s.enabled)) {
      issues.push(`Profile "${prof.name}" has zero enabled DPI stages.`);
    }
    if (!prof.buttonMappings?.some((m) => m.actionType === 'left_click')) {
      issues.push(`Profile "${prof.name}" lacks a Left Click button assignment.`);
    }
  }
  if (state.settings.doubleClickFaultThresholdMs < 10 || state.settings.doubleClickFaultThresholdMs > 120) {
    issues.push('Double-click fault threshold is outside safe range (10–120 ms).');
  }
  return { ok: issues.length === 0, issues };
}

export function getStorageFootprintBytes(): {
  totalBytes: number;
  profilesBytes: number;
  settingsBytes: number;
  presetsBytes: number;
} {
  const measure = (key: string) => {
    try {
      return new Blob([localStorage.getItem(key) || '']).size;
    } catch {
      return 0;
    }
  };
  const profilesBytes = measure(STORAGE_KEYS.PROFILES);
  const settingsBytes = measure(STORAGE_KEYS.SETTINGS);
  const presetsBytes =
    measure(STORAGE_KEYS.RGB_PRESETS) +
    measure(STORAGE_KEYS.CUSTOM_COLORS) +
    measure(STORAGE_KEYS.BUTTON_PRESETS);
  return {
    totalBytes: profilesBytes + settingsBytes + presetsBytes,
    profilesBytes,
    settingsBytes,
    presetsBytes,
  };
}

export async function resetAllDataToDefaults(): Promise<{
  profiles: MouseProfile[];
  activeProfileId: string;
  rgbPresets: RgbPreset[];
  customColors: string[];
  buttonPresets: ButtonProfilePreset[];
  settings: AppSettings;
}> {
  Object.values(STORAGE_KEYS).forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
  });
  const fresh = {
    profiles: INITIAL_PROFILES,
    activeProfileId: INITIAL_PROFILES[0].id,
    rgbPresets: INITIAL_RGB_PRESETS,
    customColors: DEFAULT_CUSTOM_COLORS,
    buttonPresets: INITIAL_BUTTON_PRESETS,
    settings: { ...DEFAULT_APP_SETTINGS },
  };
  await syncDisk(fresh);
  writeLocalJson(STORAGE_KEYS.PROFILES, fresh.profiles);
  localStorage.setItem(STORAGE_KEYS.ACTIVE_PROFILE_ID, fresh.activeProfileId);
  writeLocalJson(STORAGE_KEYS.RGB_PRESETS, fresh.rgbPresets);
  writeLocalJson(STORAGE_KEYS.CUSTOM_COLORS, fresh.customColors);
  writeLocalJson(STORAGE_KEYS.BUTTON_PRESETS, fresh.buttonPresets);
  writeLocalJson(STORAGE_KEYS.SETTINGS, fresh.settings);
  return fresh;
}

export function validateImportedSettings(raw: unknown): {
  settings: AppSettings | null;
  error?: string;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { settings: null, error: 'Settings file must contain a JSON object.' };
  }
  const src = (raw as Record<string, unknown>).settings
    ? ((raw as Record<string, unknown>).settings as Record<string, unknown>)
    : (raw as Record<string, unknown>);
  if (!src || typeof src !== 'object') {
    return { settings: null, error: 'Missing valid settings object.' };
  }

  const validAccents = new Set(['blue', 'cyan', 'emerald', 'amber', 'silver']);
  const validModules = new Set([
    'overview',
    'rgb-studio',
    'button-studio',
    'dpi-performance',
    'click-lab',
    'device-manager',
    'profiles',
    'diagnostics',
    'settings',
  ]);

  const merged: AppSettings = {
    theme: 'dark',
    accentColor:
      typeof src.accentColor === 'string' && validAccents.has(src.accentColor)
        ? (src.accentColor as AppSettings['accentColor'])
        : DEFAULT_APP_SETTINGS.accentColor,
    reducedMotion: Boolean(src.reducedMotion),
    language: 'en',
    startupModule:
      typeof src.startupModule === 'string' && validModules.has(src.startupModule)
        ? (src.startupModule as AppSettings['startupModule'])
        : DEFAULT_APP_SETTINGS.startupModule,
    autoScanOnLaunch:
      typeof src.autoScanOnLaunch === 'boolean'
        ? src.autoScanOnLaunch
        : DEFAULT_APP_SETTINGS.autoScanOnLaunch,
    autoWatchDevices:
      typeof src.autoWatchDevices === 'boolean'
        ? src.autoWatchDevices
        : DEFAULT_APP_SETTINGS.autoWatchDevices,
    launchAtWindowsLogin:
      typeof src.launchAtWindowsLogin === 'boolean'
        ? src.launchAtWindowsLogin
        : DEFAULT_APP_SETTINGS.launchAtWindowsLogin,
    minimizeToTray:
      typeof src.minimizeToTray === 'boolean'
        ? src.minimizeToTray
        : DEFAULT_APP_SETTINGS.minimizeToTray,
    startMinimizedToTray:
      typeof src.startMinimizedToTray === 'boolean'
        ? src.startMinimizedToTray
        : DEFAULT_APP_SETTINGS.startMinimizedToTray,
    doubleClickFaultThresholdMs: Number.isFinite(Number(src.doubleClickFaultThresholdMs))
      ? Math.max(15, Math.min(90, Math.round(Number(src.doubleClickFaultThresholdMs))))
      : DEFAULT_APP_SETTINGS.doubleClickFaultThresholdMs,
    confirmProfileDeletion:
      typeof src.confirmProfileDeletion === 'boolean'
        ? src.confirmProfileDeletion
        : DEFAULT_APP_SETTINGS.confirmProfileDeletion,
    strictHardwareWriteLock: true,
  };
  return { settings: merged };
}
