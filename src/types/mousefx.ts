export type ModuleId =
  | 'overview'
  | 'rgb-studio'
  | 'button-studio'
  | 'dpi-performance'
  | 'click-lab'
  | 'device-manager'
  | 'profiles'
  | 'diagnostics'
  | 'settings';

export type TransportSource =
  | 'electron-ipc'
  | 'node-hid'
  | 'webhid'
  | 'host-usb-bridge'
  | 'standard-os-pointer';

/**
 * Exact connection states requested for device reporting.
 * Never fabricates hardware presence.
 */
export type DeviceConnectionState =
  | 'connected'           // Verified target VID 0x30FA & PID 0x1440 detected
  | 'disconnected'        // Target GM333 not detected on USB/HID bus
  | 'unsupported'         // Connected USB/HID mouse(s) found, or same VID with different PID
  | 'unavailable'         // Device detected but access denied / busy / driver unavailable
  | 'communication_error'; // Scanner or HID layer threw an error

export interface UsbHidCollectionInfo {
  usagePage: number;
  usage: number;
  type?: number;
  inputReportsCount: number;
  outputReportsCount: number;
  featureReportsCount: number;
}

export interface DetectedHardwareDevice {
  id: string;
  vid: number;
  pid: number;
  vidHex: string; // e.g. "30FA"
  pidHex: string; // e.g. "1440"
  productName: string;
  manufacturer: string;
  interfaceNumber?: number;
  usagePage?: number;
  usage?: number;
  devicePath?: string;
  transportSource: TransportSource;
  isTargetDevice: boolean;
  isTargetVendor: boolean;
  opened: boolean;
  accessError?: string;
  collections: UsbHidCollectionInfo[];
  rawInstanceId?: string;
  detectedAt: string;
}

export interface HidLibraryStatus {
  available: boolean;
  library: 'node-hid' | 'none';
  version: string | null;
  deviceCount: number;
  error: string | null;
}

export type CapabilityStatus =
  | 'verified'
  | 'preview_only'
  | 'protocol_pending'
  | 'unsupported';

export type CapabilityCategory =
  | 'detection'
  | 'input_testing'
  | 'lighting'
  | 'buttons'
  | 'performance'
  | 'profiles'
  | 'diagnostics'
  | 'security';

export interface DeviceCapability {
  id: string;
  name: string;
  category: CapabilityCategory;
  status: CapabilityStatus;
  summary: string;
  technicalNotes: string;
  requiresVerifiedHardwareProtocol: boolean;
}

export interface DeviceCompatibilitySpec {
  modelId: string;
  marketingName: string;
  vendorName: string;
  chipsetFamily: string;
  targetVid: number;
  targetPid: number;
  targetVidHex: string;
  targetPidHex: string;
  provisionalIdentification: boolean;
  connectionType: 'Wired USB';
  dimensionsMm: string;
  cableSpec: string;
  switchSpec: string;
  buttonCountPublished: number;
  dpiStagesPublished: number[];
  pollingRateHzPublished: number;
  usbInterfaceExpectation: string;
  protocolVerificationState: 'unverified_read_only' | 'partially_verified' | 'verified';
  safetyPolicy: string;
  protocolNotes: string[];
  capabilities: DeviceCapability[];
}

export type RgbEffectMode =
  | 'static'
  | 'breathing'
  | 'rainbow'
  | 'wave'
  | 'reverse'
  | 'breeze';

export type RgbDirection = 'forward' | 'reverse';

export interface RgbConfiguration {
  mode: RgbEffectMode;
  hex: string;
  r: number;
  g: number;
  b: number;
  brightness: number; // 0 - 100
  speed: number;      // 1 - 10
  direction: RgbDirection;
  intensity: number;  // 0 - 100
}

export interface RgbPreset {
  id: string;
  name: string;
  config: RgbConfiguration;
  isBuiltIn?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ButtonActionType =
  | 'default'
  | 'left_click'
  | 'right_click'
  | 'middle_click'
  | 'forward'
  | 'backward'
  | 'shortcut'
  | 'multimedia'
  | 'disabled';

export interface ButtonMapping {
  buttonIndex: number; // 1..8
  keyId:
    | 'left'
    | 'right'
    | 'middle'
    | 'fire'
    | 'side_forward'
    | 'side_back'
    | 'dpi_cycle'
    | 'rgb_cycle';
  physicalLabel: string;
  defaultActionLabel: string;
  actionType: ButtonActionType;
  customValue?: string; // shortcut string or multimedia action name
  assignedAction: string; // human-readable label
  isHardwareWriteSupported: boolean;
}

export interface ButtonProfilePreset {
  id: string;
  name: string;
  description: string;
  mappings: ButtonMapping[];
  updatedAt: string;
}

export interface DpiStageConfig {
  stage: number; // 1..6
  dpi: number;   // 200..12800
  enabled: boolean;
  colorHex: string;
}

export type ProfileCategory =
  | 'Default'
  | 'Gaming'
  | 'Productivity'
  | 'Precision'
  | 'Custom';

export interface MouseProfile {
  id: string;
  name: string;
  category: ProfileCategory;
  description: string;
  createdAt: string;
  updatedAt: string;
  targetVidHex: string;
  targetPidHex: string;
  dpiStages: DpiStageConfig[];
  activeDpiStageIndex: number;
  publishedPollingRateHz: number; // Read-only reference spec (1000 Hz)
  rgb: RgbConfiguration;
  buttonMappings: ButtonMapping[];
  isBuiltInDefault?: boolean;
}

export interface ClickLabSessionMetrics {
  leftClicks: number;
  rightClicks: number;
  middleClicks: number;
  backButtonClicks: number;
  forwardButtonClicks: number;
  scrollUpTicks: number;
  scrollDownTicks: number;
  scrollLeftTicks: number;
  scrollRightTicks: number;
  totalDistancePx: number;
  peakVelocityPxPerSec: number;
  estimatedPollingHz: number;
  fastestDoubleClickMs: number | null;
  slowestClickIntervalMs: number | null;
  averageClickIntervalMs: number | null;
  clickIntervalSumMs: number;
  clickIntervalCount: number;
  potentialDoubleClickFaults: number; // intervals < threshold
  sessionDurationMs: number;
  lastButtonEventLabel: string;
  lastEventTimestamp: string | null;
}

export interface ClickEventRecord {
  id: string;
  buttonName: string;
  buttonCode: number;
  deltaFromPreviousSameButtonMs: number | null;
  isBounceFault: boolean;
  coords: string;
  timestamp: string;
}

export type AppEventLevel = 'info' | 'success' | 'warning' | 'error';

export type AppEventCategory =
  | 'device'
  | 'hardware'
  | 'rgb'
  | 'buttons'
  | 'dpi'
  | 'profile'
  | 'click_lab'
  | 'diagnostics'
  | 'settings'
  | 'storage';

export interface AppLogEntry {
  id: string;
  timestamp: string;
  level: AppEventLevel;
  category: AppEventCategory;
  title: string;
  detail: string;
}

export interface SecurityAuditCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface DiagnosticReport {
  reportId: string;
  generatedAt: string;
  applicationName: string;
  applicationVersion: string;
  runtimeBridge: string;
  hostEnvironment: {
    platform: string;
    arch: string;
    osRelease: string;
    electronVersion: string;
    nodeVersion: string;
    chromeVersion: string;
    language: string;
    screenResolution: string;
    devicePixelRatio: number;
    webHidSupported: boolean;
    electronBridgeDetected: boolean;
  };
  hidLibraryStatus: HidLibraryStatus;
  targetSpecification: {
    model: string;
    vidHex: string;
    pidHex: string;
    provisionalStatus: string;
    protocolState: string;
  };
  connectionSummary: {
    state: DeviceConnectionState;
    statusHeadline: string;
    targetDeviceMatched: boolean;
    enumeratedDeviceCount: number;
    osPointerObserved: boolean;
    lastScanTimestamp: string | null;
  };
  configIntegrity: {
    ok: boolean;
    storageLocation: string;
    profileCount: number;
    activeProfileName: string;
    issues: string[];
  };
  enumeratedDevices: DetectedHardwareDevice[];
  gm333Probe?: Gm333ProbeResult | null;
  gm333ConfigDump?: Gm333ConfigDumpResult | null;
  clickLabTelemetry: ClickLabSessionMetrics;
  recentDeviceEvents: AppLogEntry[];
  errorLogs: AppLogEntry[];
  securityAudit: SecurityAuditCheck[];
  notes: string[];
}

export type AccentColorId = 'blue' | 'cyan' | 'emerald' | 'amber' | 'silver';

export type LanguageCode = 'en';

export interface AppSettings {
  theme: 'dark';
  accentColor: AccentColorId;
  reducedMotion: boolean;
  language: LanguageCode;
  startupModule: ModuleId;
  autoScanOnLaunch: boolean;
  autoWatchDevices: boolean;
  launchAtWindowsLogin: boolean;
  minimizeToTray: boolean;
  startMinimizedToTray: boolean;
  doubleClickFaultThresholdMs: number;
  confirmProfileDeletion: boolean;
  strictHardwareWriteLock: boolean;
}

export interface PersistedAppData {
  schemaVersion: number;
  updatedAt?: string;
  profiles?: MouseProfile[];
  activeProfileId?: string;
  rgbPresets?: RgbPreset[];
  customColors?: string[];
  buttonPresets?: ButtonProfilePreset[];
  settings?: Partial<AppSettings>;
}

export interface HardwareScanResponse {
  devices: DetectedHardwareDevice[];
  platform: string;
  method: string;
  note: string;
  hidStatus?: HidLibraryStatus;
  error?: string;
}

export interface SystemInfoResponse {
  platform: string;
  release: string;
  arch: string;
  nodeVersion: string;
  electronVersion: string;
  chromeVersion: string;
  appVersion: string;
  userDataPath: string;
  storageFilePath: string;
  isPackaged: boolean;
}

export interface Gm333NativeLedMode {
  id: number;
  slug: string;
  label: string;
  usesColor: boolean;
}

export interface Gm333InterfaceInfo {
  path: string;
  interfaceNumber: number;
  usagePage: number;
  usage: number;
  product: string;
  hasReportId7: boolean;
  isConfigCandidate: boolean;
}

export interface Gm333ProbeResult {
  ok: boolean;
  verifiedSignature: boolean;
  interfacePath: string | null;
  interfaceNumber: number | null;
  usagePage: number | null;
  statusReplyHex: string | null;
  pollingRateHz: number | null;
  activeProfileIndex: number | null;
  liveLedModeId: number | null;
  liveLedModeLabel: string | null;
  allInterfaces: Gm333InterfaceInfo[];
  message: string;
  error?: string;
}

export interface Gm333ConfigDumpResult {
  ok: boolean;
  backupPath: string | null;
  headerHex: string | null;
  headerValid: boolean;
  configHex: string | null;
  decoded: {
    pollingRateHz: number | null;
    activeDpiStage: number | null;
    dpiEnabledMaskHex: string | null;
    ledModeId: number | null;
    ledModeLabel: string | null;
    brightnessNibble: number | null;
    fireTimeMs: number | null;
  } | null;
  message: string;
  error?: string;
}

export interface Gm333LiveRgbRequest {
  modeId: number;     // 0..13
  speed: number;      // 0..5
  brightness: number; // 0..4
  r: number;          // 0..255
  g: number;          // 0..255
  b: number;          // 0..255
}

export interface Gm333LiveRgbResult {
  ok: boolean;
  executedOnHardware: boolean;
  verifiedReadback: boolean;
  requestedModeId: number;
  reportedModeId: number | null;
  statusReplyHex: string | null;
  packetsSent: number;
  message: string;
  error?: string;
}

export interface MouseFxElectronAPI {
  isElectron: true;
  platform: string;
  scanUsbDevices: () => Promise<HardwareScanResponse>;
  getHidStatus: () => Promise<HidLibraryStatus>;
  getSystemInfo: () => Promise<SystemInfoResponse>;
  loadPersistedData: () => Promise<{ exists: boolean; data: PersistedAppData | null; path: string; error?: string }>;
  savePersistedData: (payload: Partial<PersistedAppData>) => Promise<{ ok: boolean; error?: string }>;
  setWindowsStartup: (enabled: boolean) => Promise<{ ok: boolean; enabled: boolean; error?: string }>;
  setTrayBehavior: (minimizeToTray: boolean) => Promise<{ ok: boolean }>;
  openExternalUrl: (url: string) => Promise<{ ok: boolean; error?: string }>;
  probeGm333Hardware: () => Promise<Gm333ProbeResult>;
  readGm333Config: () => Promise<Gm333ConfigDumpResult>;
  applyGm333LiveRgb: (req: Gm333LiveRgbRequest) => Promise<Gm333LiveRgbResult>;
  onTrayAction: (callback: (action: 'rescan' | 'open-rgb' | 'open-diagnostics') => void) => () => void;
}

export interface ToastMessage {
  id: string;
  level: AppEventLevel;
  title: string;
  description?: string;
}

declare global {
  interface Window {
    mousefxIPC?: MouseFxElectronAPI;
  }
}
