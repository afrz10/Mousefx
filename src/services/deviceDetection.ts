import {
  DetectedHardwareDevice,
  DeviceConnectionState,
  UsbHidCollectionInfo,
} from '../types/mousefx';
import {
  formatHex4,
  isTargetGm333,
  isTargetVendor,
  TARGET_PID,
  TARGET_VID,
} from './deviceCompatibility';

interface WebHidCollectionReport {
  reportId?: number;
}

interface WebHidCollection {
  usagePage?: number;
  usage?: number;
  type?: number;
  inputReports?: WebHidCollectionReport[];
  outputReports?: WebHidCollectionReport[];
  featureReports?: WebHidCollectionReport[];
}

interface WebHidDevice {
  vendorId: number;
  productId: number;
  productName?: string;
  opened: boolean;
  collections?: WebHidCollection[];
}

interface NavigatorWithHid extends Navigator {
  hid?: {
    getDevices: () => Promise<WebHidDevice[]>;
    requestDevice: (options: {
      filters: Array<{
        vendorId?: number;
        productId?: number;
        usagePage?: number;
        usage?: number;
      }>;
    }) => Promise<WebHidDevice[]>;
  };
}

export interface DeviceScanResult {
  devices: DetectedHardwareDevice[];
  connectionState: DeviceConnectionState;
  targetDevice: DetectedHardwareDevice | null;
  scanTimestamp: string;
  scanSourcesUsed: string[];
  webHidSupported: boolean;
  electronIpcAvailable: boolean;
  scanNotes: string[];
}

export function isWebHidAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'hid' in navigator;
}

export function isElectronBridgeAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.mousefxIPC?.isElectron);
}

function mapWebHidDevice(dev: WebHidDevice, index: number): DetectedHardwareDevice {
  const vid = dev.vendorId || 0;
  const pid = dev.productId || 0;
  const vidHex = formatHex4(vid);
  const pidHex = formatHex4(pid);
  const collections: UsbHidCollectionInfo[] = (dev.collections || []).map((c) => ({
    usagePage: c.usagePage ?? 0,
    usage: c.usage ?? 0,
    type: c.type,
    inputReportsCount: c.inputReports?.length ?? 0,
    outputReportsCount: c.outputReports?.length ?? 0,
    featureReportsCount: c.featureReports?.length ?? 0,
  }));

  return {
    id: `webhid-${vidHex}-${pidHex}-${index}`,
    vid,
    pid,
    vidHex,
    pidHex,
    productName: dev.productName?.trim() || `USB HID Device (${vidHex}:${pidHex})`,
    manufacturer: isTargetVendor(vid)
      ? 'ANT Esports / Instant Microelectronics (0x30FA)'
      : `USB Vendor 0x${vidHex}`,
    transportSource: 'webhid',
    isTargetDevice: isTargetGm333(vid, pid),
    isTargetVendor: isTargetVendor(vid),
    opened: Boolean(dev.opened),
    collections,
    detectedAt: new Date().toISOString(),
  };
}

export function computeConnectionState(
  devices: DetectedHardwareDevice[]
): DeviceConnectionState {
  if (devices.some((d) => d.isTargetDevice)) {
    return 'target_connected';
  }
  if (devices.some((d) => d.isTargetVendor)) {
    return 'vendor_match_detected';
  }
  if (devices.length > 0) {
    return 'generic_hid_detected';
  }
  return 'no_hid_enumerated';
}

/**
 * Performs a real, non-faked hardware scan across available runtime layers:
 * 1. Electron Windows Main Process IPC (if running inside Electron desktop app)
 * 2. Local Node Host USB / PnP Enumeration endpoint (/api/hardware/scan)
 * 3. Browser WebHID previously-authorized devices (navigator.hid.getDevices)
 */
export async function scanConnectedHardware(): Promise<DeviceScanResult> {
  const discoveredMap = new Map<string, DetectedHardwareDevice>();
  const scanSourcesUsed: string[] = [];
  const scanNotes: string[] = [];
  const webHidSupported = isWebHidAvailable();
  const electronIpcAvailable = isElectronBridgeAvailable();

  // 1. Electron Main Process IPC Scan (Windows PnP / HID)
  if (electronIpcAvailable && window.mousefxIPC) {
    try {
      const ipcResult = await window.mousefxIPC.scanUsbDevices();
      scanSourcesUsed.push(`Electron IPC (${ipcResult.method})`);
      for (const dev of ipcResult.devices || []) {
        const key = `${dev.vidHex}:${dev.pidHex}:${dev.productName}`;
        discoveredMap.set(key, dev);
      }
      if (ipcResult.error) {
        scanNotes.push(`Electron IPC scan note: ${ipcResult.error}`);
      }
    } catch (err) {
      scanNotes.push(
        `Electron IPC scan error: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  // 2. Host OS Local Server USB / PnP Bridge (/api/hardware/scan)
  try {
    const response = await fetch('/api/hardware/scan', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      const data = (await response.json()) as {
        devices?: DetectedHardwareDevice[];
        method?: string;
        note?: string;
      };
      if (data.method) {
        scanSourcesUsed.push(`Host OS Bridge (${data.method})`);
      }
      if (data.note) {
        scanNotes.push(data.note);
      }
      for (const dev of data.devices || []) {
        const key = `${dev.vidHex}:${dev.pidHex}`;
        if (!discoveredMap.has(key)) {
          discoveredMap.set(key, dev);
        }
      }
    }
  } catch {
    // Running without local server endpoint or offline
  }

  // 3. WebHID Authorized Devices
  if (webHidSupported) {
    try {
      const nav = navigator as NavigatorWithHid;
      const hidDevices = (await nav.hid?.getDevices()) || [];
      scanSourcesUsed.push('WebHID (navigator.hid.getDevices)');
      hidDevices.forEach((rawDev, idx) => {
        const mapped = mapWebHidDevice(rawDev, idx);
        const key = `${mapped.vidHex}:${mapped.pidHex}`;
        // WebHID provides rich collection info, so merge or set
        discoveredMap.set(key, mapped);
      });
    } catch (err) {
      scanNotes.push(
        `WebHID enumeration note: ${
          err instanceof Error ? err.message : 'Permission policy restricted in iframe'
        }`
      );
    }
  }

  const devices = Array.from(discoveredMap.values()).sort((a, b) => {
    if (a.isTargetDevice !== b.isTargetDevice) return a.isTargetDevice ? -1 : 1;
    if (a.isTargetVendor !== b.isTargetVendor) return a.isTargetVendor ? -1 : 1;
    return a.productName.localeCompare(b.productName);
  });

  const connectionState = computeConnectionState(devices);
  const targetDevice = devices.find((d) => d.isTargetDevice) || null;

  if (devices.length === 0) {
    scanNotes.push(
      'No USB/HID mouse descriptors were returned by the current host enumeration. Standard OS pointer input remains active for Click Lab testing.'
    );
  }

  return {
    devices,
    connectionState,
    targetDevice,
    scanTimestamp: new Date().toISOString(),
    scanSourcesUsed,
    webHidSupported,
    electronIpcAvailable,
    scanNotes,
  };
}

/**
 * Prompts the user via WebHID chooser to authorize the ANT Esports GM333 (VID 0x30FA, PID 0x1440)
 * or any connected USB HID mouse for direct VID/PID and descriptor inspection.
 */
export async function requestWebHidMouseAuthorization(
  filterToTargetOnly = false
): Promise<{
  granted: boolean;
  message: string;
  scanResult: DeviceScanResult;
}> {
  if (!isWebHidAvailable()) {
    const scanResult = await scanConnectedHardware();
    return {
      granted: false,
      message:
        'WebHID API is not available in this browser context. Run MOUSEFX in Electron on Windows or open in a top-level Chromium/Edge window for interactive WebHID chooser access.',
      scanResult,
    };
  }

  try {
    const nav = navigator as NavigatorWithHid;
    const filters = filterToTargetOnly
      ? [{ vendorId: TARGET_VID, productId: TARGET_PID }, { vendorId: TARGET_VID }]
      : [
          { vendorId: TARGET_VID, productId: TARGET_PID },
          { vendorId: TARGET_VID },
          { usagePage: 0x01, usage: 0x02 }, // Generic Desktop: Mouse
          { usagePage: 0x01, usage: 0x01 }, // Generic Desktop: Pointer
        ];

    const selected = (await nav.hid?.requestDevice({ filters })) || [];
    const scanResult = await scanConnectedHardware();

    if (selected.length === 0) {
      return {
        granted: false,
        message: 'No HID device was selected in the permission prompt.',
        scanResult,
      };
    }

    const first = selected[0];
    const hexId = `${formatHex4(first.vendorId)}:${formatHex4(first.productId)}`;
    return {
      granted: true,
      message: `Authorized USB HID device ${first.productName || hexId} (VID ${formatHex4(
        first.vendorId
      )} / PID ${formatHex4(first.productId)}).`,
      scanResult,
    };
  } catch (err) {
    const scanResult = await scanConnectedHardware();
    return {
      granted: false,
      message: `WebHID chooser could not open (${
        err instanceof Error ? err.message : String(err)
      }). Note: Embedded iframe sandboxes restrict WebHID popups; use the desktop Electron build or top-level window on Windows 10/11.`,
      scanResult,
    };
  }
}
