# MOUSEFX — Windows 10/11 Desktop Testing & Hardware Verification Guide

## 1. Target Hardware Specification
- **Product**: MOUSEFX Desktop Mouse Customization & Diagnostic Utility
- **Initial Target Device**: ANT Esports GM333 Optical Gaming Mouse
- **Provisional Identifiers**: `VID 0x30FA` (`30FA`) / `PID 0x1440` (`1440`)
- **Controller Family**: Instant Microelectronics USB Gaming Controller Family
- **Safety Mode**: Strict Read-Only Hardware Safety Lock (`isWriteProtocolVerified = false`). No unverified outbound feature reports are transmitted to the mouse.

## 2. Modular Architecture
- `src/services/deviceDetection.ts` — Multi-layer USB/HID enumeration (Electron Windows PnP IPC, Local Node Host Bridge, and WebHID).
- `src/services/deviceCompatibility.ts` — Modular compatibility registry and capability evaluator for `VID 30FA : PID 1440`.
- `src/services/hardwareCommunication.ts` — Hardware transport abstraction (`driver-instant-30fa-1440`) enforcing the read-only safety lock until protocol packets are verified.
- `src/services/diagnosticService.ts` — Diagnostic snapshot generator, security audit checker, and `.JSON` / `.TXT` report exporter.
- `src/services/configurationStorage.ts` — Dual local storage persistence (`%APPDATA%\MOUSEFX\mousefx-config.json` / `./data/mousefx-config.json` + renderer cache).
- `electron/main.ts` & `electron/preload.ts` — Hardened Electron main and preload processes (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `requestedExecutionLevel: asInvoker`).

## 3. Running & Testing on Windows 10 / 11

### Option A: Local Development & Host PnP Bridge
```bash
npm install
npm run dev
```
This launches the Vite + Node host bridge on `http://localhost:3000`. On Windows 10/11, `/api/hardware/scan` executes a non-elevated `Get-PnpDevice -PresentOnly -Class 'Mouse','HIDClass'` query to detect `VID_30FA&PID_1440` and all connected USB mice. You can also click **Inspect USB HID Device** to inspect HID report collections via WebHID.

### Option B: Electron Desktop Window on Windows 10 / 11
1. Install Electron dev dependencies on your Windows workstation:
   ```bash
   npm install --save-dev electron electron-builder
   ```
2. Build the frontend and launch the Electron shell:
   ```bash
   npm run build
   npx electron ./electron/main.ts
   ```
3. Verify in **Diagnostics**:
   - Confirm `Target Matched: YES` when the ANT Esports GM333 (`VID 30FA / PID 1440`) is plugged in.
   - Export the `.JSON` and `.TXT` diagnostic reports for hardware protocol verification.
