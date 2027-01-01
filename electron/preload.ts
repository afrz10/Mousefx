import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

const ALLOWED_INVOKE_CHANNELS = {
  SCAN_DEVICES: 'mousefx:scan-devices',
  HID_STATUS: 'mousefx:hid-status',
  SYSTEM_INFO: 'mousefx:system-info',
  LOAD_STORAGE: 'mousefx:load-storage',
  SAVE_STORAGE: 'mousefx:save-storage',
  SET_WINDOWS_STARTUP: 'mousefx:set-startup',
  SET_TRAY_BEHAVIOR: 'mousefx:set-tray-behavior',
  OPEN_EXTERNAL: 'mousefx:open-external',
} as const;

const TRAY_ACTION_CHANNEL = 'mousefx:tray-action';

type TrayAction = 'rescan' | 'open-rgb' | 'open-diagnostics';

contextBridge.exposeInMainWorld('mousefxIPC', {
  isElectron: true as const,
  platform: process.platform,
  scanUsbDevices: () => ipcRenderer.invoke(ALLOWED_INVOKE_CHANNELS.SCAN_DEVICES),
  getHidStatus: () => ipcRenderer.invoke(ALLOWED_INVOKE_CHANNELS.HID_STATUS),
  getSystemInfo: () => ipcRenderer.invoke(ALLOWED_INVOKE_CHANNELS.SYSTEM_INFO),
  loadPersistedData: () => ipcRenderer.invoke(ALLOWED_INVOKE_CHANNELS.LOAD_STORAGE),
  savePersistedData: (payload: Record<string, unknown>) =>
    ipcRenderer.invoke(ALLOWED_INVOKE_CHANNELS.SAVE_STORAGE, payload),
  setWindowsStartup: (enabled: boolean) =>
    ipcRenderer.invoke(ALLOWED_INVOKE_CHANNELS.SET_WINDOWS_STARTUP, Boolean(enabled)),
  setTrayBehavior: (minimizeToTray: boolean) =>
    ipcRenderer.invoke(ALLOWED_INVOKE_CHANNELS.SET_TRAY_BEHAVIOR, Boolean(minimizeToTray)),
  openExternalUrl: (url: string) =>
    ipcRenderer.invoke(ALLOWED_INVOKE_CHANNELS.OPEN_EXTERNAL, String(url)),
  onTrayAction: (callback: (action: TrayAction) => void) => {
    const listener = (_event: IpcRendererEvent, action: unknown) => {
      if (action === 'rescan' || action === 'open-rgb' || action === 'open-diagnostics') {
        callback(action);
      }
    };
    ipcRenderer.on(TRAY_ACTION_CHANNEL, listener);
    return () => {
      ipcRenderer.removeListener(TRAY_ACTION_CHANNEL, listener);
    };
  },
});
