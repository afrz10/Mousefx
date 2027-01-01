import type {
  DetectedHardwareDevice,
  MouseProfile,
  RgbConfiguration,
} from '../../types/mousefx';
import {
  ANT_ESPORTS_GM333_SPEC,
  TARGET_PID,
  TARGET_PID_HEX,
  TARGET_VID,
  TARGET_VID_HEX,
} from './DeviceProtocol';

export interface HardwareCommandResult {
  executedOnHardware: boolean;
  status:
    | 'preview_only'
    | 'blocked_unverified_protocol'
    | 'no_target_device'
    | 'read_only_success'
    | 'unavailable'
    | 'error';
  title: string;
  message: string;
  timestamp: string;
}

/**
 * Modular hardware driver for ANT Esports GM333 (provisional 0x30FA:0x1440).
 * Keeps write transmission locked until physical packet capture and readback
 * verification are completed on an actual GM333 unit.
 */
export class GM333Driver {
  readonly driverId = 'gm333-instant-30fa-1440';
  readonly targetVid = TARGET_VID;
  readonly targetPid = TARGET_PID;
  readonly isWriteProtocolVerified = false;

  canControlHardware(targetDevice: DetectedHardwareDevice | null): boolean {
    return (
      this.isWriteProtocolVerified &&
      Boolean(targetDevice?.isTargetDevice) &&
      !targetDevice?.accessError
    );
  }

  probeDevice(targetDevice: DetectedHardwareDevice | null): HardwareCommandResult {
    const timestamp = new Date().toISOString();
    if (!targetDevice) {
      return {
        executedOnHardware: false,
        status: 'no_target_device',
        title: 'GM333 Not Detected',
        message: `Target device (VID 0x${TARGET_VID_HEX} / PID 0x${TARGET_PID_HEX}) is not currently present on the USB/HID bus.`,
        timestamp,
      };
    }

    if (targetDevice.accessError) {
      return {
        executedOnHardware: false,
        status: 'unavailable',
        title: 'Device Access Unavailable',
        message: targetDevice.accessError,
        timestamp,
      };
    }

    return {
      executedOnHardware: false,
      status: 'read_only_success',
      title: 'Read-Only Descriptor Check Passed',
      message: `Matched ${targetDevice.productName} (0x${targetDevice.vidHex}:0x${targetDevice.pidHex}) via ${targetDevice.transportSource}. Write protocol remains locked for safety.`,
      timestamp,
    };
  }

  applyRgb(
    rgb: RgbConfiguration,
    targetDevice: DetectedHardwareDevice | null
  ): HardwareCommandResult {
    const timestamp = new Date().toISOString();
    if (!targetDevice) {
      return {
        executedOnHardware: false,
        status: 'preview_only',
        title: 'Preview Updated (No Mouse Connected)',
        message: `${rgb.mode.toUpperCase()} (${rgb.hex}, ${rgb.brightness}% brightness) applied to Visual Preview Mode and saved locally. Physical hardware was not modified.`,
        timestamp,
      };
    }

    return {
      executedOnHardware: false,
      status: 'blocked_unverified_protocol',
      title: 'Saved as Preview Only — Hardware Write Locked',
      message: `GM333 (${targetDevice.vidHex}:${targetDevice.pidHex}) is detected, but RGB HID commands are not verified for this model yet. No bytes were sent to the mouse.`,
      timestamp,
    };
  }

  applyProfile(
    profile: MouseProfile,
    targetDevice: DetectedHardwareDevice | null
  ): HardwareCommandResult {
    const timestamp = new Date().toISOString();
    if (!targetDevice) {
      return {
        executedOnHardware: false,
        status: 'no_target_device',
        title: 'Profile Active Locally',
        message: `"${profile.name}" is active in MOUSEFX local storage. Connect VID 0x${TARGET_VID_HEX} / PID 0x${TARGET_PID_HEX} once hardware protocol verification is complete.`,
        timestamp,
      };
    }

    return {
      executedOnHardware: false,
      status: 'blocked_unverified_protocol',
      title: 'Profile Active Locally — Hardware Sync Locked',
      message: `"${profile.name}" was activated locally. ${ANT_ESPORTS_GM333_SPEC.safetyPolicy}`,
      timestamp,
    };
  }
}

export const gm333Driver = new GM333Driver();
