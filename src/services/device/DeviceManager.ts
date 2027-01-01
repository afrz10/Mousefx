import type {
  CapabilityStatus,
  DetectedHardwareDevice,
  DeviceConnectionState,
  HidLibraryStatus,
} from '../../types/mousefx';
import {
  ANT_ESPORTS_GM333_SPEC,
  TARGET_PID_HEX,
  TARGET_VID_HEX,
} from './DeviceProtocol';
import {
  requestWebHidAuthorization,
  scanUsbBus,
} from './UsbScanner';

export interface DeviceManagerSnapshot {
  devices: DetectedHardwareDevice[];
  targetDevice: DetectedHardwareDevice | null;
  connectionState: DeviceConnectionState;
  scanTimestamp: string;
  sourcesUsed: string[];
  notes: string[];
  hidStatus: HidLibraryStatus;
  errorMessage?: string;
}

export function classifyConnectionState(
  devices: DetectedHardwareDevice[],
  hadCommunicationError: boolean
): DeviceConnectionState {
  if (hadCommunicationError && devices.length === 0) {
    return 'communication_error';
  }
  const target = devices.find((d) => d.isTargetDevice);
  if (target) {
    return target.accessError ? 'unavailable' : 'connected';
  }
  if (devices.some((d) => d.isTargetVendor) || devices.length > 0) {
    return 'unsupported';
  }
  return 'disconnected';
}

export function describeConnectionState(
  state: DeviceConnectionState,
  targetDevice: DetectedHardwareDevice | null
): { label: string; detail: string } {
  switch (state) {
    case 'connected':
      return {
        label: 'Connected',
        detail: `ANT Esports GM333 matched at VID 0x${targetDevice?.vidHex || TARGET_VID_HEX} / PID 0x${targetDevice?.pidHex || TARGET_PID_HEX} (read-only safe mode).`,
      };
    case 'unavailable':
      return {
        label: 'Device unavailable',
        detail: targetDevice?.accessError || 'Device detected but inaccessible or busy.',
      };
    case 'unsupported':
      return {
        label: 'Unsupported device',
        detail: `Non-GM333 USB/HID device(s) detected. Target VID 0x${TARGET_VID_HEX} / PID 0x${TARGET_PID_HEX} not matched.`,
      };
    case 'communication_error':
      return {
        label: 'Communication error',
        detail: 'USB/HID enumeration encountered an error. Review Diagnostics logs and try again.',
      };
    case 'disconnected':
    default:
      return {
        label: 'Disconnected',
        detail: `Target VID 0x${TARGET_VID_HEX} / PID 0x${TARGET_PID_HEX} is not currently detected.`,
      };
  }
}

export function getCapabilityCounts(): Record<CapabilityStatus, number> {
  return ANT_ESPORTS_GM333_SPEC.capabilities.reduce<Record<CapabilityStatus, number>>(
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

export async function performDeviceScan(): Promise<DeviceManagerSnapshot> {
  const result = await scanUsbBus();
  const targetDevice = result.devices.find((d) => d.isTargetDevice) || null;
  const connectionState = classifyConnectionState(
    result.devices,
    result.hadCommunicationError
  );

  return {
    devices: result.devices,
    targetDevice,
    connectionState,
    scanTimestamp: new Date().toISOString(),
    sourcesUsed: result.sourcesUsed,
    notes: result.notes,
    hidStatus: result.hidStatus,
    errorMessage: result.errorMessage,
  };
}

export async function authorizeAndScanWebHid(): Promise<{
  granted: boolean;
  message: string;
  snapshot: DeviceManagerSnapshot;
}> {
  const auth = await requestWebHidAuthorization(false);
  const snapshot = await performDeviceScan();
  return {
    granted: auth.granted,
    message: auth.message,
    snapshot,
  };
}
