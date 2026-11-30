import {
  CapabilityStatus,
  DetectedHardwareDevice,
  DeviceCapability,
  DeviceCompatibilitySpec,
} from '../types/mousefx';

export const TARGET_VID = 0x30fa;
export const TARGET_PID = 0x1440;
export const TARGET_VID_HEX = '30FA';
export const TARGET_PID_HEX = '1440';

export const ANT_ESPORTS_GM333_SPEC: DeviceCompatibilitySpec = {
  modelId: 'ant-esports-gm333',
  marketingName: 'ANT Esports GM333 Optical Gaming Mouse',
  vendorName: 'ANT Esports / Instant Microelectronics (Provisional)',
  chipsetFamily: 'Instant Microelectronics USB Gaming Controller Family (VID 0x30FA)',
  targetVid: TARGET_VID,
  targetPid: TARGET_PID,
  targetVidHex: TARGET_VID_HEX,
  targetPidHex: TARGET_PID_HEX,
  provisionalIdentification: true,
  usbInterfaceExpectation:
    'Composite USB HID Device (MI_00 Boot Mouse Interface, MI_01 Vendor-Defined Feature/Control Interface)',
  protocolVerificationState: 'unverified_read_only',
  safetyPolicy:
    'Strict Read-Only Hardware Safety Lock: Outbound USB Feature Report / Control Transfer writes to VID 30FA : PID 1440 are disabled until packet structures and checksums are captured and verified on physical hardware.',
  capabilities: [
    {
      id: 'usb-vid-pid-identification',
      name: 'USB VID / PID Hardware Enumeration',
      category: 'detection',
      status: 'verified',
      summary: 'Identifies VID 30FA and PID 1440 across Windows PnP, WebHID, and Electron IPC.',
      technicalNotes:
        'Compares enumerated 16-bit vendor and product identifiers against target 0x30FA:0x1440 without sending intrusive USB control packets.',
      requiresVerifiedHardwareProtocol: false,
    },
    {
      id: 'hid-descriptor-inspection',
      name: 'HID Collection & Usage Page Inspection',
      category: 'detection',
      status: 'verified',
      summary: 'Reads exposed HID usage pages, input/output/feature report counts.',
      technicalNotes:
        'Inspects standard Generic Desktop (0x01) and vendor-specific usage pages exposed by the Windows HID driver stack.',
      requiresVerifiedHardwareProtocol: false,
    },
    {
      id: 'click-lab-switch-telemetry',
      name: 'Click Lab Switch & Debounce Testing',
      category: 'input_testing',
      status: 'verified',
      summary: 'Real-time Left, Right, Middle, XButton1 (Back), XButton2 (Forward) and Scroll testing.',
      technicalNotes:
        'Captures high-resolution pointer and wheel events with sub-millisecond delta calculation to detect unintended switch chatter (<45ms bounce).',
      requiresVerifiedHardwareProtocol: false,
    },
    {
      id: 'movement-polling-estimator',
      name: 'Pointer Trajectory & Polling Cadence Analyzer',
      category: 'input_testing',
      status: 'verified',
      summary: 'Live 2D movement vector canvas, velocity tracking, and event report rate estimation.',
      technicalNotes:
        'Samples high-frequency pointermove deltas via requestAnimationFrame and performance.now() timestamps.',
      requiresVerifiedHardwareProtocol: false,
    },
    {
      id: 'local-profile-storage',
      name: 'Multi-Profile Configuration Management',
      category: 'profiles',
      status: 'verified',
      summary: 'Create, save, rename, duplicate, delete, load, and export local configuration profiles.',
      technicalNotes:
        'Persists structured JSON profiles locally so configurations are ready to flash once hardware write packets are enabled.',
      requiresVerifiedHardwareProtocol: false,
    },
    {
      id: 'diagnostic-report-generator',
      name: 'Hardware & Environment Diagnostic Export',
      category: 'diagnostics',
      status: 'verified',
      summary: 'Generates structured JSON and plain-text diagnostic snapshots for Windows testing.',
      technicalNotes:
        'Aggregates USB enumeration records, HID report counts, click telemetry metrics, and Electron security posture checks.',
      requiresVerifiedHardwareProtocol: false,
    },
    {
      id: 'rgb-studio-software-preview',
      name: 'RGB Studio Lighting & Effect Simulator',
      category: 'lighting',
      status: 'preview_only',
      summary: 'Interactive HEX picker, RGB sliders, presets, Static/Breathing/Rainbow/Wave previews.',
      technicalNotes:
        'Renders real-time software lighting simulations on the GM333 multi-zone chassis preview and saves parameters to the active profile.',
      requiresVerifiedHardwareProtocol: false,
    },
    {
      id: 'hardware-rgb-register-write',
      name: 'Onboard RGB Controller Hardware Write',
      category: 'lighting',
      status: 'protocol_pending',
      summary: 'Direct USB Feature Report write to physical LED controller on ANT Esports GM333.',
      technicalNotes:
        'Blocked by Safety Policy. Requires verified report ID, 8/16/64-byte payload layout, and checksum validation for VID 30FA : PID 1440.',
      requiresVerifiedHardwareProtocol: true,
    },
    {
      id: 'hardware-dpi-stage-write',
      name: 'Optical Sensor Hardware DPI Register Sync',
      category: 'performance',
      status: 'protocol_pending',
      summary: 'Writing custom DPI stage tables directly to mouse onboard memory.',
      technicalNotes:
        'Profile stores DPI stages locally, but physical DPI changes currently must be cycled via the physical DPI button on the mouse.',
      requiresVerifiedHardwareProtocol: true,
    },
    {
      id: 'hardware-polling-rate-write',
      name: 'Hardware USB Polling Rate Reconfiguration',
      category: 'performance',
      status: 'protocol_pending',
      summary: 'Changing hardware USB bInterval polling frequency (125Hz / 250Hz / 500Hz / 1000Hz).',
      technicalNotes:
        'Click Lab measures actual operating report cadence; writing new polling rate flags to the MCU requires verified vendor packet spec.',
      requiresVerifiedHardwareProtocol: true,
    },
    {
      id: 'hardware-eeprom-button-remap',
      name: 'Onboard EEPROM Button & Macro Flashing',
      category: 'performance',
      status: 'protocol_pending',
      summary: 'Reprogramming physical mouse switch assignments in onboard non-volatile memory.',
      technicalNotes:
        'Button mapping definitions can be configured in profiles, but hardware EEPROM writes remain locked until protocol verification.',
      requiresVerifiedHardwareProtocol: true,
    },
    {
      id: 'kernel-keystroke-interceptor',
      name: 'Global Background Keystroke Hook / Logger',
      category: 'security',
      status: 'unsupported',
      summary: 'System-wide background keyboard interception or low-level input hooking.',
      technicalNotes:
        'Permanently excluded by MOUSEFX Security Architecture. No keystroke logging or background hooks are permitted.',
      requiresVerifiedHardwareProtocol: false,
    },
  ],
};

export const COMPATIBILITY_REGISTRY: DeviceCompatibilitySpec[] = [
  ANT_ESPORTS_GM333_SPEC,
];

export function formatHex4(value: number): string {
  return value.toString(16).toUpperCase().padStart(4, '0');
}

export function isTargetGm333(vid: number, pid: number): boolean {
  return vid === TARGET_VID && pid === TARGET_PID;
}

export function isTargetVendor(vid: number): boolean {
  return vid === TARGET_VID;
}

export function getCapabilityCounts(spec: DeviceCompatibilitySpec = ANT_ESPORTS_GM333_SPEC): Record<CapabilityStatus, number> {
  return spec.capabilities.reduce<Record<CapabilityStatus, number>>(
    (acc, cap) => {
      acc[cap.status] = (acc[cap.status] || 0) + 1;
      return acc;
    },
    {
      verified: 0,
      preview_only: 0,
      protocol_pending: 0,
      unsupported: 0,
    }
  );
}

export function evaluateDeviceMatch(devices: DetectedHardwareDevice[]): {
  matchedSpec: DeviceCompatibilitySpec;
  targetDevice: DetectedHardwareDevice | null;
  vendorMatchedDevices: DetectedHardwareDevice[];
  otherHidDevices: DetectedHardwareDevice[];
} {
  const targetDevice =
    devices.find((d) => d.vid === TARGET_VID && d.pid === TARGET_PID) || null;
  const vendorMatchedDevices = devices.filter(
    (d) => d.vid === TARGET_VID && d.pid !== TARGET_PID
  );
  const otherHidDevices = devices.filter((d) => d.vid !== TARGET_VID);

  return {
    matchedSpec: ANT_ESPORTS_GM333_SPEC,
    targetDevice,
    vendorMatchedDevices,
    otherHidDevices,
  };
}
