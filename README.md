# MOUSEFX

Offline Windows 10/11 desktop customization, diagnostics, and hardware control software for the **ANT Esports GM333** gaming mouse (confirmed `VID 0x30FA / PID 0x1440`).

Built by **Afruz** · Repository: https://github.com/afrz10/Mousefx

## What's New in v1.1.0
- Confirmed `VID 0x30FA / PID 0x1440` live on physical ANT Esports GM333 hardware on Windows.
- **Read-Only Protocol Probe (`Report ID 7`)**: Validates Instant A825 signature (`b3=0x09, b5=0x00`) on `usagePage 0xFF01` with zero outbound writes, reporting live polling rate, active profile, LED mode, and all `30FA:1440` HID interfaces.
- **Read-Only Config Snapshot & Auto-Backup (`0x00–0x7F`)**: Pure `0x18 0x05` read opcode dumps onboard memory and saves JSON backups to `%APPDATA%\MOUSEFX\backups\` without modifying any bytes.
- **Volatile Live RAM RGB (`0x13 / 0x14`)**: 14 native Instant A825 hardware lighting modes, speed (`0–5`), brightness (`0–4`), RGB colors, and readback verification. Zero flash wear — power-cycling restores saved onboard lighting.
- Persistent flash writes (DPI/polling/button EEPROM) and flash header (`0x00–0x07`) remain locked until a real GM333 backup dump is reviewed.

## Key Features
- **Overview**: Real-time connection status, confirmed vs. detected VID/PID, quick summaries, and session activity log.
- **RGB Studio**: Strictly separates **Visual Preview Mode** (6 animated effects, HEX/RGB/picker, presets, custom swatches) from **Hardware Control Mode** (signature-gated volatile RAM lighting with readback check).
- **Button Studio**: Interactive 8-button GM333 schematic with Left-Click protection and local button profile presets (blueprint only until EEPROM writes are verified).
- **DPI & Performance**: Published 6-stage DPI baseline (`1000 / 1600 / 3200 / 6400 / 9600 / 12800 DPI`), per-stage toggles/colors, and read-only polling rate info.
- **Click Lab**: Safe arena-scoped switch tester (M1/M2/M3/X1/X2/Scroll), Start/Stop timer, CPS, click interval statistics, double-click bounce alerts, and JSON export.
- **Device Manager**: Multi-layer USB/HID discovery (`node-hid`, Windows PnP, WebHID), `Probe Protocol`, `Read & Backup Config`, `30FA:1440` interface table, and GM333 compatibility matrix.
- **Profiles**: Offline profiles (`Default`, `Gaming`, `Productivity`, `Precision`, `Custom`) with atomic disk persistence (`%APPDATA%\MOUSEFX\mousefx-config.json`), CRUD, and validated JSON import/export.
- **Diagnostics**: Live OS, Electron, Node.js, `node-hid` status, GM333 probe/backup telemetry, config integrity check, security audit, events/error logs, and TXT/JSON report export.
- **Settings**: Minimize to tray, optional start with Windows, accent colors, reduced animations, language-ready architecture, settings export/import, and confirmation dialogs.

## Architecture
- `electron/` — Hardened Electron main process (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`), validated IPC handlers, system tray, atomic JSON storage, USB scanner, and `gm333ProtocolService.ts`.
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
