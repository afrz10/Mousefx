# MOUSEFX — Windows 10/11 Testing & Hardware Verification Guide

## 1. Target Hardware Specification
- **Application**: MOUSEFX Desktop Utility (`v1.0.0`)
- **Developer**: Built by Afruz
- **Target Device**: ANT Esports GM333 Gaming Mouse (Wired USB)
- **Provisional Identifiers**: `VID 0x30FA` (`30FA`) / `PID 0x1440` (`1440`)
- **Published Specs**: 8 buttons, 6 DPI levels (`1000 / 1600 / 3200 / 6400 / 9600 / 12800 DPI`), 1000 Hz polling rate, Huano switches, 126 × 82 × 42 mm, 1.5 m braided cable.
- **Safety Posture**: **Read-Only Hardware Safety Lock** (`isWriteProtocolVerified = false`). No unverified HID feature reports, flash writes, or firmware commands are transmitted.

## 2. Verification Status Summary

### Verified Working (Offline)
- USB VID/PID discovery via Windows `Get-PnpDevice`, native `node-hid` (`v3.5.0` prebuilt `win32-x64` N-API addon), and WebHID.
- HID interface & usage page inspection (read-only).
- RGB Studio Visual Preview Mode (Static, Breathing, Rainbow, Wave, Reverse, Breeze, brightness, speed, direction, intensity, custom swatches, preset CRUD).
- Button Studio blueprint editor (8 published buttons, Left-Click safety guard, presets).
- DPI & Performance blueprint editor (6 published stages, enable/disable guards, per-stage color, read-only polling rate info).
- Click Lab input telemetry (Start/Stop test, duration timer, Left/Right/Middle/X1/X2/Scroll counts, intervals, CPS, bounce detection, JSON export).
- Profiles manager (`Default`, `Gaming`, `Productivity`, `Precision`, `Custom`), CRUD, validated import/export, atomic disk persistence (`%APPDATA%\MOUSEFX\mousefx-config.json`).
- Diagnostics (OS, Electron, Node.js, `node-hid` status, config integrity, security audit, events/errors logs, TXT/JSON export).
- Settings (system tray, minimize to tray, optional start with Windows, accent colors, reduced motion, export/import/reset with confirmation dialogs).

### Pending Physical Hardware Verification
- Confirming exact `VID`/`PID` on a physically connected ANT Esports GM333.
- Confirming physical HID report descriptor (`MI_00` / `MI_01` usage pages & report IDs).
- Verifying onboard RGB control packets (currently **Preview Only**).
- Verifying onboard DPI register writes & polling-rate configurability.
- Verifying onboard EEPROM button remapping.

### Unsupported / Excluded
- Automatic game detection (not implemented).
- Firmware flashing / VID-PID header modification (permanently excluded).
- Background keystroke logging / kernel hooks (permanently excluded).

## 3. Running & Packaging on Windows 10 / 11

```bash
npm install
npm run lint
npm run build:all
npm run electron:start
```

To build Windows installer (`.exe`) and Portable executable:
```bash
npm run dist:win
```

Outputs are placed in `release/`:
- `MOUSEFX-Setup-1.0.0-x64.exe` (Windows installer with desktop & Start Menu shortcuts)
- `MOUSEFX-Portable-1.0.0-x64.exe` (Portable executable)
- `win-unpacked/` (Unpacked application directory)

## 4. Physical GM333 Verification Checklist on Windows
1. Plug in the ANT Esports GM333 directly to a motherboard USB port.
2. Launch `MOUSEFX` and open **Device Manager**.
3. Confirm whether **Connected** appears with `VID 0x30FA / PID 0x1440` (or note the actual detected VID/PID if different).
4. Open **Diagnostics** and export both `.TXT` and `.JSON` reports to capture OS interface paths, `node-hid` count, and usage pages for protocol verification.
5. Open **Click Lab**, click **Start Test**, verify M1, M2, M3, X1 (Back), X2 (Forward), and scroll wheel ticks register accurately without bounce faults.
