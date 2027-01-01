/**
 * MOUSEFX Electron Main Process (Windows 10/11 Desktop Target)
 * Security Posture:
 * - contextIsolation: true
 * - nodeIntegration: false
 * - sandbox: true
 * - webSecurity: true
 * - Strict IPC allowlist & input validation
 * - Allowlisted external URL launching
 * - Standard user execution (asInvoker)
 */

import { app, BrowserWindow, Menu, nativeImage, session, Tray } from 'electron';
import fs from 'fs';
import path from 'path';
import { IPC_CHANNELS, registerIpcHandlers } from './ipc/handlers';
import { loadConfigFromDisk } from './services/storageService';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let minimizeToTrayEnabled = false;

function resolveResourcePath(filename: string): string {
  const candidates = [
    path.join(process.resourcesPath || '', filename),
    path.join(__dirname, '../../resources', filename),
    path.join(app.getAppPath(), 'resources', filename),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[1];
}

function showMainWindow(): void {
  if (!mainWindow) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function sendTrayAction(action: 'rescan' | 'open-rgb' | 'open-diagnostics'): void {
  showMainWindow();
  mainWindow?.webContents.send(IPC_CHANNELS.TRAY_ACTION, action);
}

function createTray(): void {
  if (tray) return;
  try {
    const trayIconPath = resolveResourcePath('tray.png');
    const icon = fs.existsSync(trayIconPath)
      ? nativeImage.createFromPath(trayIconPath)
      : nativeImage.createEmpty();

    tray = new Tray(icon);
    tray.setToolTip('MOUSEFX — ANT Esports GM333 Control');

    const contextMenu = Menu.buildFromTemplate([
      { label: 'Open MOUSEFX', click: () => showMainWindow() },
      { type: 'separator' },
      { label: 'Scan USB Devices', click: () => sendTrayAction('rescan') },
      { label: 'RGB Studio', click: () => sendTrayAction('open-rgb') },
      { label: 'Diagnostics', click: () => sendTrayAction('open-diagnostics') },
      { type: 'separator' },
      {
        label: 'Quit MOUSEFX',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(contextMenu);
    tray.on('click', () => showMainWindow());
    tray.on('double-click', () => showMainWindow());
  } catch {
    // Tray may be unavailable on minimal headless window managers
    tray = null;
  }
}

function createMainWindow(): void {
  const persisted = loadConfigFromDisk(app.getPath('userData'));
  const startMinimized = Boolean(persisted.data?.settings?.startMinimizedToTray);
  minimizeToTrayEnabled = Boolean(persisted.data?.settings?.minimizeToTray);

  const iconPath = resolveResourcePath('icon.png');
  const appIcon = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : undefined;

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    show: !startMinimized,
    title: 'MOUSEFX — Gaming Mouse Customization & Control',
    backgroundColor: '#0A0B0E',
    autoHideMenuBar: true,
    icon: appIcon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  // Strict navigation and popup lock
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const devUrl = process.env.VITE_DEV_SERVER_URL;
    if (devUrl && targetUrl.startsWith(devUrl)) return;
    if (targetUrl.startsWith('file://')) return;
    event.preventDefault();
  });

  // Only allow read-only HID permission checks
  mainWindow.webContents.session.setDevicePermissionHandler((details) => {
    return details.deviceType === 'hid';
  });

  // Offline-safe Content-Security-Policy header
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (!devUrl) {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self';",
          ],
        },
      });
    });
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting && minimizeToTrayEnabled && tray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (devUrl) {
    mainWindow.loadURL(devUrl).catch((err) => {
      console.error('Failed to load dev server URL:', err);
    });
  } else {
    const indexHtml = path.join(__dirname, '../../dist/index.html');
    mainWindow.loadFile(indexHtml).catch((err) => {
      console.error('Failed to load production index.html:', err);
    });
  }
}

// Enforce single running instance
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.mousefx.desktop');
    registerIpcHandlers({
      onMinimizeToTrayChange: (enabled: boolean) => {
        minimizeToTrayEnabled = enabled;
      },
    });
    createTray();
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      } else {
        showMainWindow();
      }
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !minimizeToTrayEnabled) {
      app.quit();
    }
  });
}
