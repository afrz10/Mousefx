import type {
  DetectedHardwareDevice,
  HidLibraryStatus,
} from '../../types/mousefx';
import {
  formatHex4,
  isTargetGm333,
  isTargetVendor,
  TARGET_PID,
  TARGET_VID,
} from './DeviceProtocol';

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

export interface NavigatorWithHid extends Navigator {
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
    addEventListener: (event: 'connect' | 'disconnect', listener: (ev: Event) => void) => void;
    removeEventListener: (event: 'connect' | 'disconnect', listener: (ev: Event) => void) => void;
  };
}

export function isWebHidAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'hid' in navigator;
}

export function isElectronBridgeAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.mousefxIPC?.isElectron);
}

export function mapWebHidDevice(dev: WebHidDevice, index: number): DetectedHardwareDevice {
  const vid = dev.vendorId || 0;
  const pid = dev.productId || 0;
  const vidHex = formatHex4(vid);
  const pidHex = formatHex4(pid);
  const collections = (dev.collections || []).map((c) => ({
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
    usagePage: collections[0]?.usagePage,
    usage: collections[0]?.usage,
    transportSource: 'webhid',
    isTargetDevice: isTargetGm333(vid, pid),
    isTargetVendor: isTargetVendor(vid),
    opened: Boolean(dev.opened),
    collections,
    detectedAt: new Date().toISOString(),
  };
}

export interface RawUsbScanOutput {
  devices: DetectedHardwareDevice[];
  sourcesUsed: string[];
  notes: string[];
  hidStatus: HidLibraryStatus;
  hadCommunicationError: boolean;
  errorMessage?: string;
}

/**
 * Multi-layer non-fabricated USB scanner:
 * 1. Electron Main Process IPC (node-hid + Windows PnP / Linux sysfs)
 * 2. Optional dev local host bridge (/api/hardware/scan) when running outside Electron
 * 3. WebHID previously authorized devices
 */
export async function scanUsbBus(): Promise<RawUsbScanOutput> {
  const discovered = new Map<string, DetectedHardwareDevice>();
  const sourcesUsed: string[] = [];
  const notes: string[] = [];
  let hadCommunicationError = false;
  let errorMessage: string | undefined;
  let hidStatus: HidLibraryStatus = {
    available: false,
    library: 'none',
    version: null,
    deviceCount: 0,
    error: isElectronBridgeAvailable()
      ? null
      : 'Native node-hid runs only inside the Electron desktop runtime.',
  };

  // Layer 1: Electron IPC
  if (isElectronBridgeAvailable() && window.mousefxIPC) {
    try {
      const ipcResult = await window.mousefxIPC.scanUsbDevices();
      sourcesUsed.push(`Electron IPC (${ipcResult.method})`);
      if (ipcResult.hidStatus) hidStatus = ipcResult.hidStatus;
      if (ipcResult.note) notes.push(ipcResult.note);
      if (ipcResult.error) {
        hadCommunicationError = true;
        errorMessage = ipcResult.error;
      }
      for (const dev of ipcResult.devices || []) {
        const key = `${dev.vidHex}:${dev.pidHex}:IF${dev.interfaceNumber ?? 'x'}:UP${dev.usagePage ?? 'x'}`;
        discovered.set(key, dev);
      }
    } catch (err) {
      hadCommunicationError = true;
      const msg = err instanceof Error ? err.message : String(err);
      errorMessage = msg;
      notes.push(`Electron IPC scan failed: ${msg}`);
    }
  } else {
    // Layer 2: Optional local dev bridge (never fails app offline)
    try {
      const res = await fetch('/api/hardware/scan', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = (await res.json()) as {
          devices?: DetectedHardwareDevice[];
          method?: string;
          note?: string;
          hidStatus?: HidLibraryStatus;
        };
        if (data.hidStatus) hidStatus = data.hidStatus;
        if (data.method) sourcesUsed.push(`Local Host Bridge (${data.method})`);
        if (data.note) notes.push(data.note);
        for (const dev of data.devices || []) {
          const key = `${dev.vidHex}:${dev.pidHex}:IF${dev.interfaceNumber ?? 'x'}`;
          discovered.set(key, dev);
        }
      }
    } catch {
      // Expected in standalone browser preview or offline static mode
    }
  }

  // Layer 3: WebHID previously-authorized devices
  if (isWebHidAvailable()) {
    try {
      const nav = navigator as NavigatorWithHid;
      const list = (await nav.hid?.getDevices()) || [];
      sourcesUsed.push('WebHID (navigator.hid.getDevices)');
      list.forEach((rawDev, idx) => {
        const mapped = mapWebHidDevice(rawDev, idx);
        const key = `${mapped.vidHex}:${mapped.pidHex}:WEB${idx}`;
        discovered.set(key, mapped);
      });
    } catch (err) {
      notes.push(
        `WebHID read restricted: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  const devices = Array.from(discovered.values()).sort((a, b) => {
    if (a.isTargetDevice !== b.isTargetDevice) return a.isTargetDevice ? -1 : 1;
    if (a.isTargetVendor !== b.isTargetVendor) return a.isTargetVendor ? -1 : 1;
    return a.productName.localeCompare(b.productName);
  });

  if (devices.length === 0 && !hadCommunicationError) {
    notes.push(
      `No USB/HID mouse descriptors matching target ${formatHex4(TARGET_VID)}:${formatHex4(TARGET_PID)} were enumerated.`
    );
  }

  return {
    devices,
    sourcesUsed,
    notes,
    hidStatus,
    hadCommunicationError,
    errorMessage,
  };
}

export async function requestWebHidAuthorization(filterToTargetOnly = false): Promise<{
  granted: boolean;
  message: string;
}> {
  if (!isWebHidAvailable()) {
    return {
      granted: false,
      message:
        'WebHID is not supported in this context. Use the Windows Electron desktop app for native USB/HID detection.',
    };
  }

  try {
    const nav = navigator as NavigatorWithHid;
    const filters = filterToTargetOnly
      ? [{ vendorId: TARGET_VID, productId: TARGET_PID }, { vendorId: TARGET_VID }]
      : [
          { vendorId: TARGET_VID, productId: TARGET_PID },
          { vendorId: TARGET_VID },
          { usagePage: 0x01, usage: 0x02 },
          { usagePage: 0x01, usage: 0x01 },
        ];

    const selected = (await nav.hid?.requestDevice({ filters })) || [];
    if (selected.length === 0) {
      return {
        granted: false,
        message: 'No HID device was selected in the chooser dialog.',
      };
    }

    const dev = selected[0];
    return {
      granted: true,
      message: `Authorized ${dev.productName || 'USB HID Device'} (VID 0x${formatHex4(dev.vendorId)} / PID 0x${formatHex4(dev.productId)}).`,
    };
  } catch (err) {
    return {
      granted: false,
      message: `WebHID authorization failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
