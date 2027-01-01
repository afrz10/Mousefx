# MOUSEFX

Offline Windows 10/11 desktop customization, diagnostics, and hardware control software for the **ANT Esports GM333** gaming mouse (provisional `VID 0x30FA / PID 0x1440`).

Built by **Afruz** · Repository: https://github.com/afrz10/Mousefx

## Key Features
- **Overview**: Real-time connection status, provisional vs. detected VID/PID, quick summaries, and session activity log.
- **RGB Studio**: Static, Breathing, Rainbow, Wave, Reverse, and Breeze lighting effects with HEX/RGB/picker, presets, custom saved colors, brightness, speed, direction, and intensity. Strictly separates **Visual Preview Mode** from locked **Hardware Control Mode**.
- **Button Studio**: Interactive 8-button GM333 schematic with Left-Click protection and local button profile presets (blueprint only until EEPROM writes are verified).
- **DPI & Performance**: Published 6-stage DPI baseline (`1000 / 1600 / 3200 / 6400 / 9600 / 12800 DPI`), per-stage toggles/colors, and read-only polling rate info.
- **Click Lab**: Safe arena-scoped switch tester (M1/M2/M3/X1/X2/Scroll), Start/Stop timer, CPS, click interval statistics, double-click bounce alerts, and JSON export.
- **Device Manager**: Multi-layer read-only USB/HID discovery (`node-hid`, Windows PnP, WebHID), interface inspection, and GM333 compatibility matrix.
- **Profiles**: Offline profiles (`Default`, `Gaming`, `Productivity`, `Precision`, `Custom`) with atomic disk persistence (`%APPDATA%\MOUSEFX\mousefx-config.json`), CRUD, and validated JSON import/export.
- **Diagnostics**: Live OS, Electron, Node.js, and `node-hid` status, config integrity check, security audit, events/error logs, and TXT/JSON report export.
- **Settings**: Minimize to tray, optional start with Windows, accent colors, reduced animations, language-ready architecture, settings export/import, and confirmation dialogs.

## Architecture
- `electron/` — Hardened Electron main process (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`), validated IPC handlers, system tray, atomic JSON storage, read-only `node-hid` + OS USB scanner.
- `src/services/` — Modular services (`device/`, `rgb/`, `buttons/`, `dpi/`, `profiles/`, `diagnostics/`, `storage/`).
- `src/pages/` — Nine dedicated views (`Overview`, `RGB Studio`, `Button Studio`, `DPI & Performance`, `Click Lab`, `Device Manager`, `Profiles`, `Diagnostics`, `Settings`).
- `src/components/ui/` — Shared dark design system primitives and reusable top-down `Gm333Svg` schematic.

## Scripts
```bash
npm install
npm run lint           # Type-check renderer & Electron main/preload
npm run build:all      # Vite production build + Electron TypeScript build
npm run electron:start # Launch Electron desktop app
npm run dist:win       # Package Windows x64 NSIS installer & Portable EXE
```

See [WINDOWS_TESTING.md](./WINDOWS_TESTING.md) for hardware verification details.
