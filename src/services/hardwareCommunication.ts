import {
  DetectedHardwareDevice,
  MouseProfile,
  RgbConfiguration,
} from '../types/mousefx';
import {
  ANT_ESPORTS_GM333_SPEC,
  TARGET_PID,
  TARGET_PID_HEX,
  TARGET_VID,
  TARGET_VID_HEX,
} from './deviceCompatibility';

export interface HardwareCommandResult {
  executedOnHardware: boolean;
  status: 'blocked_unverified_protocol' | 'no_target_device' | 'read_only_success' | 'error';
  title: string;
  message: string;
  timestamp: string;
  targetVidHex: string;
  targetPidHex: string;
}

export interface HardwareProtocolDriver {
  driverId: string;
  targetVid: number;
  targetPid: number;
  isWriteProtocolVerified: boolean;
  expectedReportLengthBytes: number;
  probeReadOnlyDescriptor: (device: DetectedHardwareDevice) => Promise<HardwareCommandResult>;
  stageRgbPreviewOnly: (rgb: RgbConfiguration) => HardwareCommandResult;
  attemptApplyProfileToHardware: (
    profile: MouseProfile,
    connectedTarget: DetectedHardwareDevice | null
  ) => Promise<HardwareCommandResult>;
}

/**
 * Modular Hardware Protocol Driver for ANT Esports GM333 (VID 0x30FA, PID 0x1440).
 * Keeps `isWriteProtocolVerified = false` until physical USB packet captures are verified.
 * Never fakes hardware execution or claims a physical write succeeded.
 */
export const gm333ProtocolDriver: HardwareProtocolDriver = {
  driverId: 'driver-instant-30fa-1440',
  targetVid: TARGET_VID,
  targetPid: TARGET_PID,
  isWriteProtocolVerified: false,
  expectedReportLengthBytes: 8,

  async probeReadOnlyDescriptor(device: DetectedHardwareDevice): Promise<HardwareCommandResult> {
    const now = new Date().toISOString();
    const collectionsCount = device.collections?.length ?? 0;
    return {
      executedOnHardware: false,
      status: 'read_only_success',
      title: 'Read-Only HID Descriptor Inspected',
      message: `Enumerated ${device.productName} (VID ${device.vidHex} / PID ${device.pidHex}) via ${device.transportSource} with ${collectionsCount} HID collection(s). No outbound feature reports were transmitted.`,
      timestamp: now,
      targetVidHex: device.vidHex,
      targetPidHex: device.pidHex,
    };
  },

  stageRgbPreviewOnly(rgb: RgbConfiguration): HardwareCommandResult {
    return {
      executedOnHardware: false,
      status: 'blocked_unverified_protocol',
      title: 'Software Preview Updated (Hardware Write Locked)',
      message: `RGB Studio updated to ${rgb.mode.toUpperCase()} (${rgb.hex}, Brightness ${rgb.brightness}%, Speed ${rgb.speed}) in software preview and profile storage. Direct USB hardware packets for VID ${TARGET_VID_HEX} / PID ${TARGET_PID_HEX} are not sent because the lighting register protocol is not yet verified.`,
      timestamp: new Date().toISOString(),
      targetVidHex: TARGET_VID_HEX,
      targetPidHex: TARGET_PID_HEX,
    };
  },

  async attemptApplyProfileToHardware(
    profile: MouseProfile,
    connectedTarget: DetectedHardwareDevice | null
  ): Promise<HardwareCommandResult> {
    const now = new Date().toISOString();

    if (!connectedTarget) {
      return {
        executedOnHardware: false,
        status: 'no_target_device',
        title: 'Saved to Local Profile Storage Only',
        message: `Profile "${profile.name}" was saved and activated in MOUSEFX software storage. Target hardware (VID ${TARGET_VID_HEX} / PID ${TARGET_PID_HEX}) is not currently enumerated.`,
        timestamp: now,
        targetVidHex: TARGET_VID_HEX,
        targetPidHex: TARGET_PID_HEX,
      };
    }

    if (!this.isWriteProtocolVerified) {
      return {
        executedOnHardware: false,
        status: 'blocked_unverified_protocol',
        title: 'Profile Active Locally — Hardware Write Safely Blocked',
        message: `Target device ${connectedTarget.productName} (VID ${connectedTarget.vidHex} / PID ${connectedTarget.pidHex}) is detected, and "${profile.name}" is active locally. Outbound USB feature report writes remain disabled under the ${ANT_ESPORTS_GM333_SPEC.safetyPolicy}`,
        timestamp: now,
        targetVidHex: connectedTarget.vidHex,
        targetPidHex: connectedTarget.pidHex,
      };
    }

    return {
      executedOnHardware: false,
      status: 'blocked_unverified_protocol',
      title: 'Protocol Verification Required',
      message: 'Hardware write transport awaits verified packet definition.',
      timestamp: now,
      targetVidHex: TARGET_VID_HEX,
      targetPidHex: TARGET_PID_HEX,
    };
  },
};
