# MOUSEFX — Windows 10/11 Testing & Hardware Verification Guide

## 1. Target Hardware Specification
- **Application**: MOUSEFX Desktop Utility (`v1.1.0`)
- **Developer**: Built by Afruz
- **Target Device**: ANT Esports GM333 Gaming Mouse (Wired USB)
- **Confirmed Identifiers**: `VID 0x30FA` (`30FA`) / `PID 0x1440` (`1440`) — confirmed on physical hardware on Windows.
- **Published Specs**: 8 buttons, 6 DPI levels (`1000 / 1600 / 3200 / 6400 / 9600 / 12800 DPI`), 1000 Hz polling rate, Huano switches, 126 × 82 × 42 mm, 1.5 m braided cable.
- **Safety Posture**: **Volatile RAM RGB Enabled (Signature-Gated) / Persistent Flash Locked**. Unrelated USB devices, persistent flash writes, flash header bytes (`0x00–0x07`), and firmware writes remain hard-blocked.

## 2. Verification Status Summary

### Verified Working
- Live physical GM333 USB VID/PID confirmation (`0x30FA:0x1440`) on Windows 10/11.
- USB/HID discovery via Windows `Get-PnpDevice`, native `node-hid` (`v3.5.0` prebuilt `win32-x64` N-API addon), and WebHID.
- RGB Studio Visual Preview Mode (Static, Breathing, Rainbow, Wave, Reverse, Breeze, brightness, speed, direction, intensity, custom swatches, preset CRUD).
- Button Studio blueprint editor (8 published buttons, Left-Click safety guard, presets).
- DPI & Performance blueprint editor (6 published stages, enable/disable guards, per-stage color, read-only polling rate info).
- Click Lab input telemetry (Start/Stop test, duration timer, Left/Right/Middle/X1/X2/Scroll counts, intervals, CPS, bounce detection, JSON export).
- Profiles manager (`Default`, `Gaming`, `Productivity`, `Precision`, `Custom`), CRUD, validated import/export, atomic disk persistence (`%APPDATA%\MOUSEFX\mousefx-config.json`).
- Diagnostics (OS, Electron, Node.js, `node-hid` status, GM333 probe & backup summary, config integrity, security audit, events/errors logs, TXT/JSON export).
- Settings (system tray, minimize to tray, optional start with Windows, accent colors, reduced motion, export/import/reset with confirmation dialogs).

### Ready for Physical GM333 Testing (v1.1.0 — built from public `0x30FA:0x1440` Instant A825 references)
- **Probe Protocol**: Pure read-only `GET_REPORT(0x07, 8)` verifying Instant A825 signature (`b3=0x09, b5=0x00`) on `usagePage 0xFF01`.
- **Read & Backup Config**: Pure read-only `0x18 0x05` dump of `0x00–0x7F` saved automatically to `%APPDATA%\MOUSEFX\backups\`.
- **Live RAM RGB (`0x13 / 0x14`)**: 14 native hardware modes with readback check (`status[7] >> 4`). Volatile RAM only — zero flash wear; unplug/replug restores onboard default lighting.

### Pending Backup Review (Still Locked)
- Persistent flash writes (onboard DPI stage values, polling rate, onboard RGB persistence).
- Onboard EEPROM button remapping (`buttons 1–8`).

### Unsupported / Permanently Excluded
- Automatic game detection (not implemented).
- Firmware flashing / VID-PID header (`0x00–0x07`) modification (permanently excluded).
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
- `MOUSEFX-Setup-1.1.0-x64.exe` (Windows installer with desktop & Start Menu shortcuts)
- `MOUSEFX-Portable-1.1.0-x64.exe` (Portable executable)
- `win-unpacked/` (Unpacked application directory)

## 4. Physical GM333 Verification Checklist (v1.1.0)
1. Install and launch `MOUSEFX-Setup-1.1.0-x64.exe` with the GM333 connected directly to a USB port.
2. Open **RGB Studio → Hardware Control Mode** and click **Probe Protocol**. Confirm signature verification passes (`MI_01 / 0xFF01`, `SIGNATURE OK`).
3. Choose a native mode (e.g. `2 — Static (Light On)` or `6 — Neon Wave`) and color, then click **Send Live RGB**. Verify the readback banner confirms the mode ID and your physical mouse LEDs change. Power-cycle/unplug the mouse to confirm default onboard lighting returns.
4. Open **Device Manager** and click **Read & Backup Config** to dump `0x00–0x7F` (read-only) into `%APPDATA%\MOUSEFX\backups\`.
5. Open **Diagnostics** and export both `.TXT` and `.JSON` reports (which now include the probe reply, interface list, and backup header) if you want persistent DPI/polling/button flash writes unlocked next.
