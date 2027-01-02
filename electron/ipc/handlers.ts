import { app, ipcMain, shell } from 'electron';
import os from 'os';
import { isAllowedExternalUrl, APP_VERSION } from '../../src/services/device/DeviceProtocol';
import { getHidLibraryStatus } from '../services/hidService';
import {
  getStorageFilePath,
  loadConfigFromDisk,
  saveConfigToDisk,
} from '../services/storageService';
import { scanHostUsbDevices } from '../services/usbScanner';

import {
  applyGm333LiveRamRgb,
  probeGm333Status,
  readGm333ConfigBackup,
} from '../services/gm333ProtocolService';

export const IPC_CHANNELS = {
  SCAN_DEVICES: 'mousefx:scan-devices',
  HID_STATUS: 'mousefx:hid-status',
  SYSTEM_INFO: 'mousefx:system-info',
  LOAD_STORAGE: 'mousefx:load-storage',
  SAVE_STORAGE: 'mousefx:save-storage',
  SET_WINDOWS_STARTUP: 'mousefx:set-startup',
  SET_TRAY_BEHAVIOR: 'mousefx:set-tray-behavior',
  OPEN_EXTERNAL: 'mousefx:open-external',
  GM333_PROBE: 'mousefx:gm333-probe',
  GM333_READ_CONFIG: 'mousefx:gm333-read-config',
  GM333_APPLY_LIVE_RGB: 'mousefx:gm333-apply-live-rgb',
  TRAY_ACTION: 'mousefx:tray-action',
} as const;

export function registerIpcHandlers(options: {
  onMinimizeToTrayChange: (enabled: boolean) => void;
}): void {
  const userDataDir = app.getPath('userData');

  // Remove any previously registered handlers to prevent duplicates on reload
  Object.values(IPC_CHANNELS).forEach((channel) => {
    if (channel !== IPC_CHANNELS.TRAY_ACTION) {
      ipcMain.removeHandler(channel);
    }
  });

  ipcMain.handle(IPC_CHANNELS.SCAN_DEVICES, async () => {
    try {
      return await scanHostUsbDevices('electron-ipc');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        devices: [],
        platform: os.platform(),
        method: 'Electron IPC USB Scanner',
        note: `Hardware scan encountered an error: ${msg}`,
        hidStatus: getHidLibraryStatus(),
        error: msg,
      };
    }
  });

  ipcMain.handle(IPC_CHANNELS.HID_STATUS, async () => {
    return getHidLibraryStatus();
  });

  ipcMain.handle(IPC_CHANNELS.SYSTEM_INFO, async () => {
    const rawAppVersion = app.getVersion();
    const resolvedAppVersion =
      app.isPackaged || (rawAppVersion && rawAppVersion !== process.versions.electron)
        ? rawAppVersion
        : APP_VERSION;
    return {
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      nodeVersion: process.versions.node || 'Unknown',
      electronVersion: process.versions.electron || 'Unknown',
      chromeVersion: process.versions.chrome || 'Unknown',
      appVersion: resolvedAppVersion,
      userDataPath: userDataDir,
      storageFilePath: getStorageFilePath(userDataDir),
      isPackaged: app.isPackaged,
    };
  });

  ipcMain.handle(IPC_CHANNELS.LOAD_STORAGE, async () => {
    return loadConfigFromDisk(userDataDir);
  });

  ipcMain.handle(IPC_CHANNELS.SAVE_STORAGE, async (_event, payload: unknown) => {
    return saveConfigToDisk(userDataDir, payload);
  });

  ipcMain.handle(IPC_CHANNELS.SET_WINDOWS_STARTUP, async (_event, enabled: unknown) => {
    if (typeof enabled !== 'boolean') {
      return { ok: false, enabled: false, error: 'Expected boolean value.' };
    }
    try {
      if (process.platform === 'win32' || process.platform === 'darwin') {
        app.setLoginItemSettings({ openAtLogin: enabled });
        return { ok: true, enabled };
      }
      return {
        ok: false,
        enabled: false,
        error: `Start with OS is supported on Windows 10/11 (current platform: ${process.platform}).`,
      };
    } catch (err) {
      return {
        ok: false,
        enabled: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  ipcMain.handle(IPC_CHANNELS.SET_TRAY_BEHAVIOR, async (_event, enabled: unknown) => {
    if (typeof enabled !== 'boolean') {
      return { ok: false };
    }
    options.onMinimizeToTrayChange(enabled);
    return { ok: true };
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_EXTERNAL, async (_event, url: unknown) => {
    if (typeof url !== 'string' || !isAllowedExternalUrl(url)) {
      return { ok: false, error: 'External URL blocked by MOUSEFX allowlist.' };
    }
    try {
      await shell.openExternal(url);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle(IPC_CHANNELS.GM333_PROBE, async () => {
    return probeGm333Status();
  });

  ipcMain.handle(IPC_CHANNELS.GM333_READ_CONFIG, async () => {
    return await readGm333ConfigBackup(userDataDir);
  });

  ipcMain.handle(IPC_CHANNELS.GM333_APPLY_LIVE_RGB, async (_event, rawReq: unknown) => {
    if (!rawReq || typeof rawReq !== 'object' || Array.isArray(rawReq)) {
      return {
        ok: false,
        executedOnHardware: false,
        verifiedReadback: false,
        requestedModeId: -1,
        reportedModeId: null,
        statusReplyHex: null,
        packetsSent: 0,
        message: 'Invalid live RGB request payload.',
      };
    }
    const r = rawReq as Record<string, unknown>;
    return await applyGm333LiveRamRgb({
      modeId: Number(r.modeId),
      speed: Number(r.speed),
      brightness: Number(r.brightness),
      r: Number(r.r),
      g: Number(r.g),
      b: Number(r.b),
    });
  });
}
