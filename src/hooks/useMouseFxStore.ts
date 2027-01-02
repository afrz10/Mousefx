import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppEventCategory,
  AppEventLevel,
  AppLogEntry,
  AppSettings,
  ButtonMapping,
  ButtonProfilePreset,
  ClickLabSessionMetrics,
  DetectedHardwareDevice,
  DeviceConnectionState,
  Gm333ConfigDumpResult,
  Gm333LiveRgbRequest,
  Gm333ProbeResult,
  HidLibraryStatus,
  ModuleId,
  MouseProfile,
  RgbConfiguration,
  RgbPreset,
} from '../types/mousefx';
import {
  authorizeAndScanWebHid,
  describeConnectionState,
  performDeviceScan,
} from '../services/device/DeviceManager';
import { gm333Driver } from '../services/device/GM333Driver';
import { getNativeLedModeLabel } from '../services/device/DeviceProtocol';
import { subscribeHidHotplug } from '../services/device/HidManager';
import { isElectronBridgeAvailable } from '../services/device/UsbScanner';
import {
  hydrateFromDisk,
  INITIAL_CLICK_LAB_METRICS,
  loadInitialCacheState,
  persistActiveProfileId,
  persistButtonPresets,
  persistCustomColors,
  persistProfiles,
  persistRgbPresets,
  persistSettings,
  resetAllDataToDefaults,
} from '../services/storage/StorageManager';

const MAX_EVENT_LOGS = 150;

export function useMouseFxStore(
  pushToast: (level: AppEventLevel, title: string, description?: string) => void
) {
  const initialCache = useRef(loadInitialCacheState()).current;

  const [isHydrated, setIsHydrated] = useState(false);
  const [storagePath, setStoragePath] = useState('Local storage');
  const [settings, setSettings] = useState<AppSettings>(initialCache.settings);
  const [profiles, setProfiles] = useState<MouseProfile[]>(initialCache.profiles);
  const [activeProfileId, setActiveProfileId] = useState<string>(initialCache.activeProfileId);
  const [rgbPresets, setRgbPresets] = useState<RgbPreset[]>(initialCache.rgbPresets);
  const [customColors, setCustomColors] = useState<string[]>(initialCache.customColors);
  const [buttonPresets, setButtonPresets] = useState<ButtonProfilePreset[]>(
    initialCache.buttonPresets
  );
  const [activeModule, setActiveModule] = useState<ModuleId>(initialCache.settings.startupModule);

  // Device state
  const [devices, setDevices] = useState<DetectedHardwareDevice[]>([]);
  const [targetDevice, setTargetDevice] = useState<DetectedHardwareDevice | null>(null);
  const [connectionState, setConnectionState] = useState<DeviceConnectionState>('disconnected');
  const [hidStatus, setHidStatus] = useState<HidLibraryStatus>({
    available: false,
    library: 'none',
    version: null,
    deviceCount: 0,
    error: null,
  });
  const [lastScanTimestamp, setLastScanTimestamp] = useState<string | null>(null);
  const [scanNotes, setScanNotes] = useState<string[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [osPointerObserved, setOsPointerObserved] = useState(false);
  const [probeResult, setProbeResult] = useState<Gm333ProbeResult | null>(null);
  const [configDump, setConfigDump] = useState<Gm333ConfigDumpResult | null>(null);
  const [isProbing, setIsProbing] = useState(false);
  const [isDumpingConfig, setIsDumpingConfig] = useState(false);
  const [isApplyingLiveRgb, setIsApplyingLiveRgb] = useState(false);
  const [clickLabMetrics, setClickLabMetrics] = useState<ClickLabSessionMetrics>(
    INITIAL_CLICK_LAB_METRICS
  );
  const [eventLogs, setEventLogs] = useState<AppLogEntry[]>([]);

  const prevConnectionRef = useRef<DeviceConnectionState>('disconnected');
  const probeResultRef = useRef<Gm333ProbeResult | null>(null);
  probeResultRef.current = probeResult;

  const logEvent = useCallback(
    (level: AppEventLevel, category: AppEventCategory, title: string, detail: string) => {
      const entry: AppLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        level,
        category,
        title,
        detail,
      };
      setEventLogs((prev) => [entry, ...prev.slice(0, MAX_EVENT_LOGS - 1)]);
    },
    []
  );

  const probeHardware = useCallback(
    async (silent = false) => {
      setIsProbing(true);
      try {
        const res = await gm333Driver.probeLiveProtocol();
        setProbeResult(res);
        logEvent(
          res.verifiedSignature ? 'success' : 'warning',
          'hardware',
          res.verifiedSignature ? 'GM333 Protocol Verified (Read-Only)' : 'Protocol Probe Incomplete',
          res.message
        );
        if (!silent) {
          pushToast(
            res.verifiedSignature ? 'success' : 'warning',
            res.verifiedSignature ? 'Instant A825 Protocol Verified' : 'Probe Notice',
            res.message
          );
        }
        return res;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        logEvent('error', 'hardware', 'Protocol Probe Error', msg);
        if (!silent) pushToast('error', 'Probe Error', msg);
        return null;
      } finally {
        setIsProbing(false);
      }
    },
    [logEvent, pushToast]
  );

  const readConfigBackup = useCallback(async () => {
    setIsDumpingConfig(true);
    try {
      const res = await gm333Driver.readConfigBackup();
      setConfigDump(res);
      logEvent(
        res.ok ? 'success' : 'error',
        'hardware',
        res.ok ? 'Config Backup Saved (0x00–0x7F)' : 'Config Read Failed',
        res.message
      );
      pushToast(
        res.ok ? (res.headerValid ? 'success' : 'warning') : 'error',
        res.ok ? 'Read-Only Backup Complete' : 'Backup Failed',
        res.message
      );
      return res;
    } finally {
      setIsDumpingConfig(false);
    }
  }, [logEvent, pushToast]);

  const applyLiveRgb = useCallback(
    async (req: Gm333LiveRgbRequest) => {
      setIsApplyingLiveRgb(true);
      try {
        const res = await gm333Driver.applyLiveRamRgb(req);
        logEvent(
          res.ok ? 'success' : res.executedOnHardware ? 'warning' : 'error',
          'rgb',
          res.ok ? 'Live RAM RGB Applied (Verified)' : 'Live RAM RGB Result',
          res.message
        );
        pushToast(
          res.ok ? 'success' : res.executedOnHardware ? 'warning' : 'error',
          res.ok ? 'Mouse RGB Updated (Live RAM)' : 'Hardware Update Notice',
          res.message
        );
        if (res.statusReplyHex && res.reportedModeId !== null) {
          setProbeResult((prev) =>
            prev
              ? {
                  ...prev,
                  statusReplyHex: res.statusReplyHex,
                  liveLedModeId: res.reportedModeId,
                  liveLedModeLabel: getNativeLedModeLabel(res.reportedModeId),
                }
              : prev
          );
        }
        return res;
      } finally {
        setIsApplyingLiveRgb(false);
      }
    },
    [logEvent, pushToast]
  );

  const scanDevices = useCallback(
    async (silent = false) => {
      setIsScanning(true);
      try {
        const snap = await performDeviceScan();
        setDevices(snap.devices);
        setTargetDevice(snap.targetDevice);
        setConnectionState(snap.connectionState);
        setHidStatus(snap.hidStatus);
        setLastScanTimestamp(snap.scanTimestamp);
        setScanNotes(snap.notes);

        const stateChanged = prevConnectionRef.current !== snap.connectionState;
        const info = describeConnectionState(snap.connectionState, snap.targetDevice);

        if (snap.connectionState === 'communication_error') {
          logEvent('error', 'device', 'USB Scan Error', snap.errorMessage || info.detail);
          if (!silent) pushToast('error', 'Device Scan Failed', snap.errorMessage || info.detail);
        } else if (stateChanged || !silent) {
          const level: AppEventLevel =
            snap.connectionState === 'connected'
              ? 'success'
              : snap.connectionState === 'unavailable'
              ? 'warning'
              : 'info';
          logEvent(level, 'device', `Device Status: ${info.label}`, info.detail);
          if (!silent) {
            pushToast(level, info.label, info.detail);
          }
        }

        if (snap.targetDevice && (stateChanged || !probeResultRef.current)) {
          probeHardware(true);
        } else if (!snap.targetDevice) {
          setProbeResult(null);
        }

        prevConnectionRef.current = snap.connectionState;
        return snap;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setConnectionState('communication_error');
        logEvent('error', 'device', 'Unexpected Scan Exception', msg);
        if (!silent) pushToast('error', 'Scan Error', msg);
        return null;
      } finally {
        setIsScanning(false);
      }
    },
    [logEvent, pushToast, probeHardware]
  );

  const authorizeWebHid = useCallback(async () => {
    const res = await authorizeAndScanWebHid();
    setDevices(res.snapshot.devices);
    setTargetDevice(res.snapshot.targetDevice);
    setConnectionState(res.snapshot.connectionState);
    setHidStatus(res.snapshot.hidStatus);
    setLastScanTimestamp(res.snapshot.scanTimestamp);
    setScanNotes(res.snapshot.notes);
    logEvent(
      res.granted ? 'success' : 'warning',
      'device',
      res.granted ? 'WebHID Device Authorized' : 'WebHID Authorization Cancelled',
      res.message
    );
    pushToast(res.granted ? 'success' : 'info', res.granted ? 'HID Authorized' : 'WebHID', res.message);
  }, [logEvent, pushToast]);

  // Hydrate persisted disk storage on launch
  useEffect(() => {
    let active = true;
    hydrateFromDisk().then((hydrated) => {
      if (!active) return;
      setProfiles(hydrated.profiles);
      setActiveProfileId(hydrated.activeProfileId);
      setRgbPresets(hydrated.rgbPresets);
      setCustomColors(hydrated.customColors);
      setButtonPresets(hydrated.buttonPresets);
      setSettings(hydrated.settings);
      setActiveModule(hydrated.settings.startupModule);
      setStoragePath(hydrated.storagePath);
      setIsHydrated(true);

      logEvent(
        hydrated.warning ? 'warning' : 'info',
        'storage',
        'Local Configuration Loaded',
        hydrated.warning
          ? `Loaded with warning: ${hydrated.warning}`
          : `Restored ${hydrated.profiles.length} profile(s) from ${hydrated.source}.`
      );

      if (hydrated.settings.autoScanOnLaunch) {
        scanDevices(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Observe real OS pointer input
  useEffect(() => {
    const onMove = () => setOsPointerObserved(true);
    window.addEventListener('pointermove', onMove, { once: true, passive: true });
    window.addEventListener('pointerdown', onMove, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
    };
  }, []);

  // Hotplug watcher (WebHID events + low-overhead optional Electron watcher)
  useEffect(() => {
    const unsubWebHid = subscribeHidHotplug((type) => {
      logEvent(
        'info',
        'device',
        type === 'connect' ? 'USB HID Connected' : 'USB HID Disconnected',
        'Re-scanning device bus after hotplug event.'
      );
      scanDevices(true);
    });

    let intervalId: number | undefined;
    if (settings.autoWatchDevices && isElectronBridgeAvailable()) {
      // Gentle 12s background check only in Electron desktop app, with cleanup
      intervalId = window.setInterval(() => {
        if (!document.hidden) {
          scanDevices(true);
        }
      }, 12000);
    }

    return () => {
      unsubWebHid();
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, [settings.autoWatchDevices, scanDevices, logEvent]);

  // Electron Tray actions
  useEffect(() => {
    if (!window.mousefxIPC?.onTrayAction) return;
    return window.mousefxIPC.onTrayAction((action) => {
      if (action === 'rescan') {
        scanDevices(false);
      } else if (action === 'open-rgb') {
        setActiveModule('rgb-studio');
      } else if (action === 'open-diagnostics') {
        setActiveModule('diagnostics');
      }
    });
  }, [scanDevices]);

  // Apply accent color & reduced motion CSS attributes to root element
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.accent = settings.accentColor;
    root.dataset.motion = settings.reducedMotion ? 'reduced' : 'full';
  }, [settings.accentColor, settings.reducedMotion]);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const updateProfiles = useCallback(
    async (next: MouseProfile[], nextActiveId?: string) => {
      setProfiles(next);
      const res = await persistProfiles(next);
      if (!res.ok) {
        logEvent('error', 'storage', 'Failed to Save Profiles', res.error || 'Unknown error');
        pushToast('error', 'Profile Save Failed', res.error);
      }
      if (nextActiveId) {
        setActiveProfileId(nextActiveId);
        await persistActiveProfileId(nextActiveId);
      }
    },
    [logEvent, pushToast]
  );

  const selectActiveProfile = useCallback(
    async (id: string) => {
      setActiveProfileId(id);
      const prof = profiles.find((p) => p.id === id);
      const res = await persistActiveProfileId(id);
      if (!res.ok) {
        pushToast('error', 'Failed to Activate Profile', res.error);
      } else if (prof) {
        logEvent('info', 'profile', `Profile Activated: ${prof.name}`, 'Active configuration updated locally (persistent flash sync locked; live RAM RGB available in RGB Studio).');
      }
    },
    [profiles, logEvent, pushToast]
  );

  const updateActiveProfileRgb = useCallback(
    async (rgb: RgbConfiguration) => {
      const updated = profiles.map((p) =>
        p.id === activeProfile.id
          ? { ...p, rgb: { ...rgb }, updatedAt: new Date().toISOString() }
          : p
      );
      await updateProfiles(updated);
      logEvent(
        'info',
        'rgb',
        'RGB Preview Saved to Profile',
        `${rgb.mode.toUpperCase()} (${rgb.hex}, ${rgb.brightness}% brightness) stored locally in "${activeProfile.name}".`
      );
    },
    [profiles, activeProfile.id, activeProfile.name, updateProfiles, logEvent]
  );

  const updateActiveProfileButtons = useCallback(
    async (mappings: ButtonMapping[]) => {
      const updated = profiles.map((p) =>
        p.id === activeProfile.id
          ? {
              ...p,
              buttonMappings: mappings.map((m) => ({ ...m })),
              updatedAt: new Date().toISOString(),
            }
          : p
      );
      await updateProfiles(updated);
      logEvent(
        'info',
        'buttons',
        'Button Blueprint Saved',
        `Saved 8-button layout locally to "${activeProfile.name}". Onboard EEPROM write not verified.`
      );
    },
    [profiles, activeProfile.id, activeProfile.name, updateProfiles, logEvent]
  );

  const updateActiveProfileDpi = useCallback(
    async (dpiStages: MouseProfile['dpiStages'], activeDpiStageIndex: number) => {
      const updated = profiles.map((p) =>
        p.id === activeProfile.id
          ? {
              ...p,
              dpiStages: dpiStages.map((s) => ({ ...s })),
              activeDpiStageIndex,
              updatedAt: new Date().toISOString(),
            }
          : p
      );
      await updateProfiles(updated);
      logEvent(
        'info',
        'dpi',
        'DPI Stages Saved to Profile',
        `Saved ${dpiStages.filter((s) => s.enabled).length} enabled stage(s) locally to "${activeProfile.name}".`
      );
    },
    [profiles, activeProfile.id, activeProfile.name, updateProfiles, logEvent]
  );

  const updateRgbPresets = useCallback(
    async (next: RgbPreset[]) => {
      setRgbPresets(next);
      const res = await persistRgbPresets(next);
      if (!res.ok) pushToast('error', 'Failed to Save RGB Presets', res.error);
    },
    [pushToast]
  );

  const updateCustomColors = useCallback(
    async (next: string[]) => {
      setCustomColors(next);
      await persistCustomColors(next);
    },
    []
  );

  const updateButtonPresets = useCallback(
    async (next: ButtonProfilePreset[]) => {
      setButtonPresets(next);
      const res = await persistButtonPresets(next);
      if (!res.ok) pushToast('error', 'Failed to Save Button Presets', res.error);
    },
    [pushToast]
  );

  const updateSettings = useCallback(
    async (next: AppSettings) => {
      setSettings(next);
      const res = await persistSettings(next);
      if (!res.ok) {
        logEvent('error', 'settings', 'Settings Save Error', res.error || 'Disk write error');
        pushToast('error', 'Failed to Save Settings', res.error);
      }
      if (window.mousefxIPC?.setTrayBehavior) {
        window.mousefxIPC.setTrayBehavior(next.minimizeToTray).catch(() => {});
      }
    },
    [logEvent, pushToast]
  );

  const factoryReset = useCallback(async () => {
    const fresh = await resetAllDataToDefaults();
    setProfiles(fresh.profiles);
    setActiveProfileId(fresh.activeProfileId);
    setRgbPresets(fresh.rgbPresets);
    setCustomColors(fresh.customColors);
    setButtonPresets(fresh.buttonPresets);
    setSettings(fresh.settings);
    setClickLabMetrics(INITIAL_CLICK_LAB_METRICS);
    logEvent('warning', 'settings', 'Factory Reset Completed', 'All local profiles, presets, and settings restored to baseline.');
    pushToast('success', 'Factory Reset Complete', 'Default profiles and settings restored.');
  }, [logEvent, pushToast]);

  return {
    isHydrated,
    storagePath,
    settings,
    profiles,
    activeProfile,
    activeProfileId,
    rgbPresets,
    customColors,
    buttonPresets,
    activeModule,
    setActiveModule,
    devices,
    targetDevice,
    connectionState,
    hidStatus,
    lastScanTimestamp,
    scanNotes,
    isScanning,
    osPointerObserved,
    setOsPointerObserved,
    probeResult,
    configDump,
    isProbing,
    isDumpingConfig,
    isApplyingLiveRgb,
    probeHardware,
    readConfigBackup,
    applyLiveRgb,
    clickLabMetrics,
    setClickLabMetrics,
    eventLogs,
    logEvent,
    scanDevices,
    authorizeWebHid,
    updateProfiles,
    selectActiveProfile,
    updateActiveProfileRgb,
    updateActiveProfileButtons,
    updateActiveProfileDpi,
    updateRgbPresets,
    updateCustomColors,
    updateButtonPresets,
    updateSettings,
    factoryReset,
  };
}
