import type {
  DeviceCapability,
  DeviceCompatibilitySpec,
  Gm333NativeLedMode,
  RgbEffectMode,
} from '../../types/mousefx';

export const APP_NAME = 'MOUSEFX';
export const APP_VERSION = '1.1.0';
export const APP_DEVELOPER = 'Afruz';
export const APP_REPO_URL = 'https://github.com/afrz10/Mousefx';

export const TARGET_VID = 0x30fa;
export const TARGET_PID = 0x1440;
export const TARGET_VID_HEX = '30FA';
export const TARGET_PID_HEX = '1440';

export const GM333_CONFIG_USAGE_PAGE = 0xff01;
export const GM333_CONFIG_REPORT_ID = 0x07;
export const GM333_CONFIG_REPORT_LEN = 8;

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

/**
 * 14 native hardware lighting modes documented for 0x30FA:0x1440 Instant A825 controllers.
 */
export const GM333_NATIVE_LED_MODES: Gm333NativeLedMode[] = [
  { id: 0, slug: 'dpi-breathing', label: 'DPI Breathing', usesColor: true },
  { id: 1, slug: 'cycle-breathing', label: 'Cycle Breathing', usesColor: false },
  { id: 2, slug: 'light-on', label: 'Static (Light On)', usesColor: true },
  { id: 3, slug: 'flowing-water', label: 'Flowing Water', usesColor: false },
  { id: 4, slug: 'mono-water', label: 'Mono Water', usesColor: true },
  { id: 5, slug: 'comet-streak', label: 'Comet Streak', usesColor: false },
  { id: 6, slug: 'neon', label: 'Neon Wave', usesColor: false },
  { id: 7, slug: 'ambilight', label: 'Ambilight', usesColor: false },
  { id: 8, slug: 'flicker', label: 'Flicker', usesColor: false },
  { id: 9, slug: 'star-trek', label: 'Star Trek', usesColor: false },
  { id: 10, slug: 'ripple', label: 'Ripple', usesColor: false },
  { id: 11, slug: 'enraptured', label: 'Enraptured', usesColor: false },
  { id: 12, slug: 'button-response', label: 'Button Response', usesColor: false },
  { id: 13, slug: 'led-off', label: 'LED Off', usesColor: false },
];

export function getNativeLedModeLabel(modeId: number | null | undefined): string {
  if (typeof modeId !== 'number') return 'Unknown';
  return GM333_NATIVE_LED_MODES.find((m) => m.id === modeId)?.label || `Mode ${modeId}`;
}

export function mapPreviewEffectToNativeModeId(mode: RgbEffectMode): number {
  switch (mode) {
    case 'static':
      return 2; // light-on
    case 'breathing':
      return 1; // cycle-breathing
    case 'rainbow':
      return 6; // neon
    case 'wave':
      return 3; // flowing-water
    case 'reverse':
      return 5; // comet-streak
    case 'breeze':
      return 7; // ambilight
    default:
      return 2;
  }
}

export const GM333_CAPABILITIES: DeviceCapability[] = [
  {
    id: 'usb-vid-pid-detection',
    name: 'USB VID / PID Hardware Discovery',
    category: 'detection',
    status: 'verified',
    summary: 'Confirmed live on ANT Esports GM333 (VID 0x30FA / PID 0x1440) on Windows.',
    technicalNotes:
      'Matches 16-bit Vendor and Product IDs via Windows PnP, native node-hid, and WebHID.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'hid-descriptor-inspection',
    name: 'HID Interface & Read-Only Status Probe',
    category: 'detection',
    status: 'verified',
    summary: 'Inspects 0x30FA:0x1440 interfaces, sends zero writes, and validates Report ID 7 status signature.',
    technicalNotes:
      'Targets vendor config interface (usage page 0xFF01, Report ID 7, 8-byte feature reports) and verifies Instant A825 signature (b3=0x09, b5=0x00).',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'hw-config-read-backup',
    name: 'Read-Only Config Snapshot & Auto-Backup (0x00–0x7F)',
    category: 'diagnostics',
    status: 'verified',
    summary: 'Reads mouse flash region using pure read-only command (0x18 0x05) and saves JSON backup.',
    technicalNotes:
      'Saves backup to %APPDATA%\\MOUSEFX\\backups\\ and decodes polling rate, DPI stage, LED mode, and header magic without writing any bytes.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'click-lab-telemetry',
    name: 'Click Lab Switch & Scroll Telemetry',
    category: 'input_testing',
    status: 'verified',
    summary: 'Measures Left, Right, Middle, Side Back (X1), Side Forward (X2), scroll ticks, click intervals, and double-click bounce.',
    technicalNotes:
      'Uses safe foreground window pointer/wheel events inside the Click Lab arena without installing global hooks.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'local-profiles',
    name: 'Offline Profile & Preset Storage',
    category: 'profiles',
    status: 'verified',
    summary: 'Create, edit, rename, duplicate, delete, import, export, and auto-restore profiles locally.',
    technicalNotes:
      'Atomic JSON persistence in %APPDATA%\\MOUSEFX\\mousefx-config.json.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'diagnostics-export',
    name: 'System Diagnostics & Report Exporter',
    category: 'diagnostics',
    status: 'verified',
    summary: 'Collects real OS, Electron, Node.js, HID library, GM333 status signature, config integrity, and event logs.',
    technicalNotes:
      'Exports structured JSON and formatted TXT reports with zero passwords, tokens, or personal telemetry.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'rgb-visual-preview',
    name: 'RGB Studio Visual Preview Engine',
    category: 'lighting',
    status: 'preview_only',
    summary: 'Real-time software preview for Static, Breathing, Rainbow, Wave, Reverse, and Breeze effects.',
    technicalNotes:
      'Software-side visualizer separated cleanly from Hardware Control Mode.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'hw-rgb-live-ram',
    name: 'Live RAM Hardware RGB Control (0x13 / 0x14)',
    category: 'lighting',
    status: 'preview_only',
    summary: 'Volatile RAM lighting control with 14 native Instant A825 modes, zero flash wear, and status readback check.',
    technicalNotes:
      'Gated by exact VID 0x30FA / PID 0x1440 / usagePage 0xFF01 match AND verified Report ID 7 status signature (b3=0x09, b5=0x00). Power-cycling restores saved onboard lighting.',
    requiresVerifiedHardwareProtocol: true,
  },
  {
    id: 'button-software-blueprint',
    name: 'Button Studio Blueprint & Profiles',
    category: 'buttons',
    status: 'preview_only',
    summary: 'Interactive 8-button GM333 mapping editor with Left-Click protection and local button profiles.',
    technicalNotes:
      'Stores desired button assignments locally until GM333 persistent flash image is verified via backup dump.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'dpi-stage-planner',
    name: 'DPI Stage Configuration Blueprint',
    category: 'performance',
    status: 'preview_only',
    summary: 'Edit the 6 published DPI stages (1000–12800 DPI), enable/disable stages, and stage indicator colors.',
    technicalNotes:
      'Stores target DPI tables locally until GM333 persistent flash table is verified.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'hw-dpi-write',
    name: 'Persistent Flash Write (DPI / Polling / Onboard RGB)',
    category: 'performance',
    status: 'protocol_pending',
    summary: 'Writing permanent settings into GM333 onboard flash memory.',
    technicalNotes:
      'Kept locked until GM333 read-only backup dump (0x00–0x7F) is reviewed to confirm exact byte offsets against Instant A825 reference models.',
    requiresVerifiedHardwareProtocol: true,
  },
  {
    id: 'hw-button-eeprom',
    name: 'Onboard EEPROM Button Remapping',
    category: 'buttons',
    status: 'protocol_pending',
    summary: 'Flashing button action tables directly to mouse flash/EEPROM.',
    technicalNotes:
      'Kept locked until GM333 backup dump confirms exact button slot order (buttons 1–8).',
    requiresVerifiedHardwareProtocol: true,
  },
  {
    id: 'auto-game-detection',
    name: 'Automatic Game Detection',
    category: 'profiles',
    status: 'unsupported',
    summary: 'Background process scanning for automatic per-game profile switching.',
    technicalNotes:
      'Not implemented in this release to avoid unnecessary background polling.',
    requiresVerifiedHardwareProtocol: false,
  },
  {
    id: 'firmware-flash-and-keylogger',
    name: 'Firmware Flashing & Keystroke Interception',
    category: 'security',
    status: 'unsupported',
    summary: 'Undocumented firmware writes, flash header (0x00–0x07) writes, or background keyloggers.',
    technicalNotes:
      'Permanently excluded and hard-blocked by MOUSEFX safety architecture.',
    requiresVerifiedHardwareProtocol: false,
  },
];

export const ANT_ESPORTS_GM333_SPEC: DeviceCompatibilitySpec = {
  modelId: 'ant-esports-gm333',
  marketingName: 'ANT Esports GM333 Gaming Mouse',
  vendorName: 'ANT Esports',
  chipsetFamily: 'Instant Microelectronics A825 Family (VID 0x30FA / PID 0x1440)',
  targetVid: TARGET_VID,
  targetPid: TARGET_PID,
  targetVidHex: TARGET_VID_HEX,
  targetPidHex: TARGET_PID_HEX,
  provisionalIdentification: false,
  connectionType: 'Wired USB',
  dimensionsMm: '126 × 82 × 42 mm (published)',
  cableSpec: '1.5 m braided USB (published)',
  switchSpec: 'Huano mechanical switches (published)',
  buttonCountPublished: 8,
  dpiStagesPublished: GM333_PUBLISHED_DPI_STAGES,
  pollingRateHzPublished: 1000,
  usbInterfaceExpectation:
    'Composite USB HID (MI_00 Boot Mouse, MI_01 Vendor Config usagePage 0xFF01, Report ID 7, 8-byte feature reports)',
  protocolVerificationState: 'partially_verified',
  safetyPolicy:
    'Safe Hardware Policy: Volatile RAM RGB writes (0x13/0x14) require verified Report ID 7 status signature (b3=0x09, b5=0x00) and perform readback check. Persistent flash writes and header bytes (0x00–0x07) remain locked.',
  protocolNotes: [
    'Confirmed live on Windows: physical ANT Esports GM333 enumerates as VID 0x30FA / PID 0x1440.',
    'Protocol follows Instant A825 Report ID 7 (8-byte feature reports on usagePage 0xFF01) documented by open-source community tools for 0x30FA:0x1440 mice.',
    'Live RAM lighting (0x13/0x14) makes zero flash writes and resets to onboard defaults after USB replug/power cycle.',
    'Config dump uses pure read command 0x18 0x05 only and saves an automatic JSON backup to %APPDATA%\\MOUSEFX\\backups\\.',
    'Persistent flash writes remain disabled until GM333 0x00–0x7F layout is verified from your unit.',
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
