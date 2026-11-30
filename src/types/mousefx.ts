export type ModuleId =
  | 'dashboard'
  | 'click-lab'
  | 'diagnostics'
  | 'rgb-studio'
  | 'profiles'
  | 'compatibility'
  | 'settings';

export type TransportSource =
  | 'electron-ipc'
  | 'webhid'
  | 'host-usb-bridge'
  | 'standard-os-pointer';

export type DeviceConnectionState =
  | 'target_connected'      // VID 30FA & PID 1440 explicitly matched via USB/HID
  | 'vendor_match_detected' // VID 30FA matched with a different PID
  | 'generic_hid_detected'  // Other real USB/HID mouse enumerated, target 30FA:1440 not found
  | 'no_hid_enumerated';    // No direct USB/HID device enumerated yet (standard OS cursor only)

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
  transportSource: TransportSource;
  isTargetDevice: boolean;
  isTargetVendor: boolean;
  opened: boolean;
  collections: UsbHidCollectionInfo[];
  rawInstanceId?: string;
  detectedAt: string;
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
  usbInterfaceExpectation: string;
  protocolVerificationState: 'unverified_read_only' | 'partially_verified' | 'verified';
  safetyPolicy: string;
  capabilities: DeviceCapability[];
}

export type RgbEffectMode = 'static' | 'breathing' | 'rainbow' | 'wave';

export interface RgbConfiguration {
  mode: RgbEffectMode;
  hex: string;
  r: number;
  g: number;
  b: number;
  brightness: number; // 0 - 100
  speed: number;      // 1 - 10
}

export interface ButtonMapping {
  buttonIndex: number;
  physicalLabel: string;
  assignedAction: string;
  isHardwareWriteSupported: boolean;
}

export interface MouseProfile {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  targetVidHex: string;
  targetPidHex: string;
  dpiStages: number[];
  activeDpiStageIndex: number;
  pollingRateHz: 125 | 250 | 500 | 1000;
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
  potentialDoubleClickFaults: number; // intervals < 45ms
  lastButtonEventLabel: string;
  lastEventTimestamp: string | null;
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
  runtimeBridge: 'Electron Windows IPC' | 'WebHID + Node Local Host Bridge';
  hostEnvironment: {
    userAgent: string;
    platform: string;
    language: string;
    screenResolution: string;
    devicePixelRatio: number;
    webHidSupported: boolean;
    electronBridgeDetected: boolean;
    serverPlatform?: string;
    serverArch?: string;
    serverRelease?: string;
  };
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
  enumeratedDevices: DetectedHardwareDevice[];
  clickLabTelemetry: ClickLabSessionMetrics;
  securityAudit: SecurityAuditCheck[];
  notes: string[];
}

export interface AppSettings {
  theme: 'dark' | 'light';
  startupModule: ModuleId;
  autoScanOnLaunch: boolean;
  launchAtWindowsLogin: boolean;
  startMinimizedToTray: boolean;
  doubleClickFaultThresholdMs: number;
  confirmProfileDeletion: boolean;
  strictHardwareWriteLock: boolean;
}

export interface MouseFxElectronAPI {
  isElectron: boolean;
  platform: string;
  scanUsbDevices: () => Promise<{
    devices: DetectedHardwareDevice[];
    platform: string;
    method: string;
    error?: string;
  }>;
  getSystemInfo: () => Promise<{
    platform: string;
    release: string;
    arch: string;
    nodeVersion: string;
    electronVersion?: string;
  }>;
  loadPersistedData: () => Promise<Record<string, unknown> | null>;
  savePersistedData: (payload: Record<string, unknown>) => Promise<{ ok: boolean }>;
  setWindowsStartup: (enabled: boolean) => Promise<{ ok: boolean; enabled: boolean }>;
}

declare global {
  interface Window {
    mousefxIPC?: MouseFxElectronAPI;
  }
}
