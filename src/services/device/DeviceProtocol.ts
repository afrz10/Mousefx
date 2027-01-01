import type { DeviceCapability, DeviceCompatibilitySpec } from '../../types/mousefx';

export const APP_NAME = 'MOUSEFX';
export const APP_VERSION = '1.0.0';
export const APP_DEVELOPER = 'Afruz';
export const APP_REPO_URL = 'https://github.com/afrz10/Mousefx';

export const TARGET_VID = 0x30fa;
export const TARGET_PID = 0x1440;
export const TARGET_VID_HEX = '30FA';
export const TARGET_PID_HEX = '1440';

export const GM333_PUBLISHED_DPI_STAGES: number[] = [
  1000,
  1600,
  3200,
  6400,
  9600,
  12800,
];

export const GM333_DEFAULT_STAGE_COLORS: string[] = [
  '#EF4444', // 1000 DPI
  '#3B82F6', // 1600 DPI
  '#10B981', // 3200 DPI
  '#F59E0B', // 6400 DPI
  '#E4E4E7', // 9600 DPI
  '#06B6D4', // 12800 DPI
];

export const GM333_CAPABILITIES: DeviceCapability[] = [
  {
    id: 'usb-vid-pid-detection',
    name: 'USB VID / PID Hardware Discovery',
    category: 'detection',
    status: 'verified',
    summary: 'Matches VID 0x30FA / PID 0x1440 via Windows PnP, node-hid read-only enumeration, and WebHID.',
    technicalNotes:
      'Compares 16-bit Vendor and Product IDs without sending outbound control packets or opening unrelated devices.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'hid-descriptor-inspection',
    name: 'HID Interface & Usage Page Inspection',
    category: 'detection',
    status: 'verified',
    summary: 'Inspects HID usage pages, interface numbers, and report counts exposed by the OS driver stack.',
    technicalNotes:
      'Read-only descriptor enumeration via WebHID collections and node-hid device metadata.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'click-lab-telemetry',
    name: 'Click Lab Switch & Scroll Telemetry',
    category: 'input_testing',
    status: 'verified',
    summary: 'Measures Left, Right, Middle, Side Back (X1), Side Forward (X2), scroll ticks, click intervals, and double-click bounce.',
    technicalNotes:
      'Uses safe foreground window pointer/wheel events inside the Click Lab arena without installing global hooks or interfering with OS mouse control.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'local-profiles',
    name: 'Offline Profile & Preset Storage',
    category: 'profiles',
    status: 'verified',
    summary: 'Create, edit, rename, duplicate, delete, import, export, and auto-restore profiles locally.',
    technicalNotes:
      'Atomic JSON persistence in %APPDATA%\\MOUSEFX\\mousefx-config.json (Electron) with localStorage fallback cache.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'diagnostics-export',
    name: 'System Diagnostics & Report Exporter',
    category: 'diagnostics',
    status: 'verified',
    summary: 'Collects real OS, Electron, Node.js, HID library, USB enumeration, config integrity, and event log reports.',
    technicalNotes:
      'Exports structured JSON and formatted TXT reports with zero passwords, tokens, or personal telemetry.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'rgb-visual-preview',
    name: 'RGB Studio Visual Preview Engine',
    category: 'lighting',
    status: 'preview_only',
    summary: 'Real-time preview for Static, Breathing, Rainbow, Wave, Reverse, and Breeze effects with brightness, speed, direction, and intensity.',
    technicalNotes:
      'Software-side canvas/SVG preview and local preset management. Never pretends preview changes affect physical LEDs.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'button-software-blueprint',
    name: 'Button Studio Blueprint & Profiles',
    category: 'buttons',
    status: 'preview_only',
    summary: 'Interactive 8-button GM333 mapping editor with Left-Click protection and local button profiles.',
    technicalNotes:
      'Stores desired button assignments locally. Onboard EEPROM remapping requires verified GM333 HID write frames.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'dpi-stage-planner',
    name: 'DPI Stage Configuration Blueprint',
    category: 'performance',
    status: 'preview_only',
    summary: 'Edit the 6 published DPI stages (1000–12800 DPI), enable/disable stages, and stage indicator colors.',
    technicalNotes:
      'Stores target DPI tables locally. Hardware DPI register writes remain locked until GM333 protocol verification.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'hw-rgb-write',
    name: 'Physical RGB Controller Write',
    category: 'lighting',
    status: 'protocol_pending',
    summary: 'Direct HID feature report write to onboard GM333 LED controller.',
    technicalNotes:
      'Locked pending physical GM333 USB packet capture. Public community docs describe 0x30FA:0x1440 Instant A825 variants (e.g., GM320), which must not be blindly applied to GM333 without readback verification.',
    requiresVerifiedHardwareProtocol: true,
  },
  {
    id: 'hw-dpi-write',
    name: 'Physical DPI Stage Register Sync',
    category: 'performance',
    status: 'protocol_pending',
    summary: 'Writing custom DPI values and active stage index into mouse onboard memory.',
    technicalNotes:
      'Blocked by read-only safety policy until GM333 register map and checksums are captured and verified on real hardware.',
    requiresVerifiedHardwareProtocol: true,
  },
  {
    id: 'hw-polling-write',
    name: 'Hardware Polling Rate Reconfiguration',
    category: 'performance',
    status: 'protocol_pending',
    summary: 'Modifying USB polling rate (1000 Hz published spec).',
    technicalNotes:
      'Displayed read-only in DPI & Performance until device-side write support is verified. No fake polling-rate toggle is exposed.',
    requiresVerifiedHardwareProtocol: true,
  },
  {
    id: 'hw-button-eeprom',
    name: 'Onboard EEPROM Button Remapping',
    category: 'buttons',
    status: 'protocol_pending',
    summary: 'Flashing button action tables directly to mouse flash/EEPROM.',
    technicalNotes:
      'Onboard memory support is not claimed or written until verified against a physical ANT Esports GM333 unit.',
    requiresVerifiedHardwareProtocol: true,
  },
  {
    id: 'auto-game-detection',
    name: 'Automatic Game Detection',
    category: 'profiles',
    status: 'unsupported',
    summary: 'Background process scanning for automatic per-game profile switching.',
    technicalNotes:
      'Not implemented in this release to avoid unnecessary background polling and OS process inspection.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'firmware-flash-and-keylogger',
    name: 'Firmware Flashing & Keystroke Interception',
    category: 'security',
    status: 'unsupported',
    summary: 'Undocumented firmware writes, VID/PID header writes, or background keyloggers.',
    technicalNotes:
      'Permanently excluded by MOUSEFX safety and security architecture.',
    requiresVerifiedHardwareProtocol: false,
  },
];

export const ANT_ESPORTS_GM333_SPEC: DeviceCompatibilitySpec = {
  modelId: 'ant-esports-gm333',
  marketingName: 'ANT Esports GM333 Gaming Mouse',
  vendorName: 'ANT Esports',
  chipsetFamily: 'Instant Microelectronics Family (Provisional VID 0x30FA)',
  targetVid: TARGET_VID,
  targetPid: TARGET_PID,
  targetVidHex: TARGET_VID_HEX,
  targetPidHex: TARGET_PID_HEX,
  provisionalIdentification: true,
  connectionType: 'Wired USB',
  dimensionsMm: '126 × 82 × 42 mm (published)',
  cableSpec: '1.5 m braided USB (published)',
  switchSpec: 'Huano mechanical switches (published)',
  buttonCountPublished: 8,
  dpiStagesPublished: GM333_PUBLISHED_DPI_STAGES,
  pollingRateHzPublished: 1000,
  usbInterfaceExpectation:
    'Composite USB HID (typical: MI_00 Boot Mouse, MI_01 Vendor-Defined Control/Feature interface — verify on physical unit)',
  protocolVerificationState: 'unverified_read_only',
  safetyPolicy:
    'Read-Only Hardware Safety Lock: No unverified USB/HID feature reports, flash writes, or firmware commands are ever sent to VID 0x30FA : PID 0x1440.',
  protocolNotes: [
    'Provisional identifiers 0x30FA:0x1440 must be confirmed on a physically attached ANT Esports GM333.',
    'Public open-source Linux projects document Instant A825 mice sharing USB 0x30FA:0x1440 (such as Ant Esports GM320 / EvoFox Blaze), using 8-byte block reads/writes over the vendor config HID interface.',
    'Because GM333 hardware revision, firmware table layout, and button codes have not been verified in this environment, MOUSEFX refuses to transmit writes derived from other models.',
    'Flash header bytes (USB VID/PID) and firmware flashing remain permanently read-only.',
  ],
  capabilities: GM333_CAPABILITIES,
};

export function formatHex4(value: number): string {
  return (value & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

export function isTargetGm333(vid: number, pid: number): boolean {
  return vid === TARGET_VID && pid === TARGET_PID;
}

export function isTargetVendor(vid: number): boolean {
  return vid === TARGET_VID;
}

export function isAllowedExternalUrl(url: string): boolean {
  return url === APP_REPO_URL || url.startsWith(`${APP_REPO_URL}/`);
}
