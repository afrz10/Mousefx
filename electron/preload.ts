/**
 * MOUSEFX Electron Secure Preload Bridge
 * - Runs with contextIsolation: true, nodeIntegration: false, sandbox: true
 * - Never exposes raw ipcRenderer, Node fs, or child_process to the renderer
 */

interface IpcRendererLike {
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
}

interface ContextBridgeLike {
  exposeInMainWorld: (apiKey: string, api: Record<string, unknown>) => void;
}

// Safely resolve electron APIs when executed inside the Electron preload runtime
// without requiring hard runtime dependency during standard Vite web builds.
function initElectronPreload() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const electron = require('electron') as {
      contextBridge: ContextBridgeLike;
      ipcRenderer: IpcRendererLike;
    };

    const ALLOWED_CHANNELS = {
      SCAN_DEVICES: 'mousefx:scan-devices',
      SYSTEM_INFO: 'mousefx:system-info',
      LOAD_STORAGE: 'mousefx:load-storage',
      SAVE_STORAGE: 'mousefx:save-storage',
      SET_WINDOWS_STARTUP: 'mousefx:set-startup',
    } as const;

    electron.contextBridge.exposeInMainWorld('mousefxIPC', {
      isElectron: true,
      platform: 'win32',
      scanUsbDevices: () =>
        electron.ipcRenderer.invoke(ALLOWED_CHANNELS.SCAN_DEVICES),
      getSystemInfo: () =>
        electron.ipcRenderer.invoke(ALLOWED_CHANNELS.SYSTEM_INFO),
      loadPersistedData: () =>
        electron.ipcRenderer.invoke(ALLOWED_CHANNELS.LOAD_STORAGE),
      savePersistedData: (payload: Record<string, unknown>) =>
        electron.ipcRenderer.invoke(ALLOWED_CHANNELS.SAVE_STORAGE, payload),
      setWindowsStartup: (enabled: boolean) =>
        electron.ipcRenderer.invoke(ALLOWED_CHANNELS.SET_WINDOWS_STARTUP, Boolean(enabled)),
    });
  } catch {
    // Not running inside Electron preload environment
  }
}

initElectronPreload();
