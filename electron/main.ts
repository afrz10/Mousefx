/**
 * MOUSEFX Electron Main Process (Windows 10/11 Desktop Target)
 * Security Posture:
 * - contextIsolation: true
 * - nodeIntegration: false
 * - sandbox: true
 * - Standard User execution (no admin privileges)
 * - Zero keystroke logging
 * - Zero external telemetry or unauthorized navigation
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { scanHostUsbDevices } from './usbScanner';

interface ElectronApp {
  whenReady: () => Promise<void>;
  getPath: (name: string) => string;
  setLoginItemSettings: (settings: { openAtLogin: boolean }) => void;
  quit: () => void;
  on: (event: string, listener: (...args: unknown[]) => void) => void;
}

interface ElectronBrowserWindow {
  loadURL: (url: string) => Promise<void>;
  loadFile: (filePath: string) => Promise<void>;
  webContents: {
    on: (event: string, listener: (e: { preventDefault: () => void }) => void) => void;
    setWindowOpenHandler: (handler: () => { action: 'deny' }) => void;
    session: {
      setDevicePermissionHandler: (
        handler: (details: { deviceType: string }) => boolean
      ) => void;
    };
  };
}

export function bootstrapElectronMain(): void {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const electron = require('electron') as {
    app: ElectronApp;
    BrowserWindow: new (options: Record<string, unknown>) => ElectronBrowserWindow;
    ipcMain: {
      handle: (
        channel: string,
        listener: (_event: unknown, ...args: unknown[]) => Promise<unknown> | unknown
      ) => void;
    };
  };

  const { app, BrowserWindow, ipcMain } = electron;

  const getStorageFilePath = (): string => {
    const userDataDir = app.getPath('userData');
    return path.join(userDataDir, 'mousefx-config.json');
  };

  // Register Secure Typed IPC Handlers
  ipcMain.handle('mousefx:scan-devices', async () => {
    return await scanHostUsbDevices('electron-ipc');
  });

  ipcMain.handle('mousefx:system-info', async () => {
    return {
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      nodeVersion: process.versions.node,
      electronVersion: process.versions.electron || 'Electron Desktop',
    };
  });

  ipcMain.handle('mousefx:load-storage', async () => {
    try {
      const file = getStorageFilePath();
      if (!fs.existsSync(file)) return null;
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      return null;
    }
  });

  ipcMain.handle('mousefx:save-storage', async (_event: unknown, payload: unknown) => {
    try {
      if (!payload || typeof payload !== 'object') return { ok: false };
      const file = getStorageFilePath();
      let existing: Record<string, unknown> = {};
      if (fs.existsSync(file)) {
        existing = JSON.parse(fs.readFileSync(file, 'utf8'));
      }
      const merged = {
        ...existing,
        ...(payload as Record<string, unknown>),
        updatedAt: new Date().toISOString(),
      };
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(merged, null, 2), 'utf8');
      return { ok: true };
    } catch {
      return { ok: false };
    }
  });

  ipcMain.handle('mousefx:set-startup', async (_event: unknown, enabled: unknown) => {
    const openAtLogin = Boolean(enabled);
    try {
      app.setLoginItemSettings({ openAtLogin });
      return { ok: true, enabled: openAtLogin };
    } catch {
      return { ok: false, enabled: false };
    }
  });

  const createMainWindow = () => {
    const win = new BrowserWindow({
      width: 1400,
      height: 880,
      minWidth: 1024,
      minHeight: 700,
      title: 'MOUSEFX — Windows Mouse Customization & Diagnostic Utility',
      backgroundColor: '#0D0F14',
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false,
      },
    });

    // Block unexpected popups or external navigation
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event) => {
      event.preventDefault();
    });

    // Permit read-only WebHID inspection for HID pointing devices
    win.webContents.session.setDevicePermissionHandler((details) => {
      return details.deviceType === 'hid';
    });

    const devServerUrl = process.env.VITE_DEV_SERVER_URL;
    if (devServerUrl) {
      win.loadURL(devServerUrl);
    } else {
      win.loadFile(path.join(__dirname, '../dist/index.html'));
    }
  };

  app.whenReady().then(() => {
    createMainWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

// Auto-start when launched via `electron` CLI
if (process.versions && 'electron' in process.versions) {
  bootstrapElectronMain();
}
