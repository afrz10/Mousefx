import type {
  DetectedHardwareDevice,
  Gm333ConfigDumpResult,
  Gm333LiveRgbRequest,
  Gm333LiveRgbResult,
  Gm333ProbeResult,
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
import { isElectronBridgeAvailable } from './UsbScanner';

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
 * Modular hardware driver for ANT Esports GM333 (confirmed 0x30FA:0x1440).
 * Supports read-only Report ID 7 status probe, pure 0x18 0x05 config dump + backup,
 * and volatile RAM live RGB control (0x13/0x14) verified by status readback.
 * Persistent flash writes remain locked until user backup dump is reviewed.
 */
export class GM333Driver {
  readonly driverId = 'gm333-instant-30fa-1440';
  readonly targetVid = TARGET_VID;
  readonly targetPid = TARGET_PID;
  readonly isPersistentFlashWriteVerified = false;

  canControlLiveRam(probeResult: Gm333ProbeResult | null): boolean {
    return Boolean(probeResult?.verifiedSignature);
  }

  async probeLiveProtocol(): Promise<Gm333ProbeResult> {
    if (!isElectronBridgeAvailable() || !window.mousefxIPC?.probeGm333Hardware) {
      return {
        ok: false,
        verifiedSignature: false,
        interfacePath: null,
        interfaceNumber: null,
        usagePage: null,
        statusReplyHex: null,
        pollingRateHz: null,
        activeProfileIndex: null,
        liveLedModeId: null,
        liveLedModeLabel: null,
        allInterfaces: [],
        message: 'Native HID protocol probe requires the Windows Electron desktop app.',
      };
    }
    return await window.mousefxIPC.probeGm333Hardware();
  }

  async readConfigBackup(): Promise<Gm333ConfigDumpResult> {
    if (!isElectronBridgeAvailable() || !window.mousefxIPC?.readGm333Config) {
      return {
        ok: false,
        backupPath: null,
        headerHex: null,
        headerValid: false,
        configHex: null,
        decoded: null,
        message: 'Read-only config dump requires the Windows Electron desktop app.',
      };
    }
    return await window.mousefxIPC.readGm333Config();
  }

  async applyLiveRamRgb(req: Gm333LiveRgbRequest): Promise<Gm333LiveRgbResult> {
    if (!isElectronBridgeAvailable() || !window.mousefxIPC?.applyGm333LiveRgb) {
      return {
        ok: false,
        executedOnHardware: false,
        verifiedReadback: false,
        requestedModeId: req.modeId,
        reportedModeId: null,
        statusReplyHex: null,
        packetsSent: 0,
        message: 'Live RAM RGB control requires the Windows Electron desktop app.',
      };
    }
    return await window.mousefxIPC.applyGm333LiveRgb(req);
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
      title: 'GM333 Detected on USB Bus',
      message: `Matched ${targetDevice.productName} (0x${targetDevice.vidHex}:0x${targetDevice.pidHex}) via ${targetDevice.transportSource}. Use "Probe Protocol" in Device Manager or RGB Studio to verify Report ID 7 live status.`,
      timestamp,
    };
  }

  applyRgbPreviewNote(
    rgb: RgbConfiguration,
    targetDevice: DetectedHardwareDevice | null
  ): HardwareCommandResult {
    const timestamp = new Date().toISOString();
    if (!targetDevice) {
      return {
        executedOnHardware: false,
        status: 'preview_only',
        title: 'Preview Saved Locally',
        message: `${rgb.mode.toUpperCase()} (${rgb.hex}, ${rgb.brightness}% brightness) saved to Visual Preview Mode. Connect your GM333 to use Hardware Control Mode.`,
        timestamp,
      };
    }

    return {
      executedOnHardware: false,
      status: 'preview_only',
      title: 'Preview Saved — Switch to Hardware Control Mode',
      message: `Saved ${rgb.mode.toUpperCase()} (${rgb.hex}) to local preview. To light up your physical GM333 (live RAM, zero flash wear), switch to the Hardware Control Mode tab above.`,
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
        message: `"${profile.name}" is active in MOUSEFX local storage. Connect VID 0x${TARGET_VID_HEX} / PID 0x${TARGET_PID_HEX}.`,
        timestamp,
      };
    }

    return {
      executedOnHardware: false,
      status: 'blocked_unverified_protocol',
      title: 'Profile Active Locally — Persistent Flash Sync Locked',
      message: `"${profile.name}" was activated locally. ${ANT_ESPORTS_GM333_SPEC.safetyPolicy}`,
      timestamp,
    };
  }
}

export const gm333Driver = new GM333Driver();
