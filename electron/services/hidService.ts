import type { DetectedHardwareDevice, HidLibraryStatus } from '../../src/types/mousefx';
import {
  formatHex4,
  isTargetGm333,
  isTargetVendor,
} from '../../src/services/device/DeviceProtocol';

interface NodeHidDeviceDescriptor {
  vendorId: number;
  productId: number;
  path?: string;
  serialNumber?: string;
  manufacturer?: string;
  product?: string;
  release?: number;
  interface?: number;
  usagePage?: number;
  usage?: number;
}

interface NodeHidModule {
  devices: () => NodeHidDeviceDescriptor[];
}

function loadNodeHid(): { mod: NodeHidModule | null; version: string | null; error: string | null } {
  try {
    // Dynamically resolve node-hid so missing native bindings never crash the app
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pkg = require('node-hid/package.json') as { version?: string };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('node-hid') as NodeHidModule;
    if (typeof mod?.devices !== 'function') {
      return {
        mod: null,
        version: pkg?.version || null,
        error: 'node-hid loaded but devices() export is unavailable.',
      };
    }
    return { mod, version: pkg?.version || null, error: null };
  } catch (err) {
    return {
      mod: null,
      version: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Returns the live status of the native node-hid library without opening any device handle.
 */
export function getHidLibraryStatus(): HidLibraryStatus {
  const { mod, version, error } = loadNodeHid();
  if (!mod) {
    return {
      available: false,
      library: 'none',
      version,
      deviceCount: 0,
      error: error || 'Native node-hid addon unavailable in current runtime.',
    };
  }

  try {
    const all = mod.devices();
    return {
      available: true,
      library: 'node-hid',
      version,
      deviceCount: Array.isArray(all) ? all.length : 0,
      error: null,
    };
  } catch (err) {
    return {
      available: false,
      library: 'node-hid',
      version,
      deviceCount: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Read-only HID enumeration via node-hid.
 * Strictly avoids opening unrelated USB devices and never transmits outbound HID reports.
 */
export function scanNodeHidDevices(): {
  status: HidLibraryStatus;
  devices: DetectedHardwareDevice[];
  note: string;
} {
  const { mod, version, error } = loadNodeHid();
  if (!mod) {
    return {
      status: {
        available: false,
        library: 'none',
        version,
        deviceCount: 0,
        error: error || 'Native node-hid addon unavailable.',
      },
      devices: [],
      note: `node-hid unavailable (${error || 'native binding not loaded'}). Falling back to OS bus enumeration.`,
    };
  }

  try {
    const rawList = mod.devices();
    const totalCount = Array.isArray(rawList) ? rawList.length : 0;
    const discovered: DetectedHardwareDevice[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < totalCount; i++) {
      const desc = rawList[i];
      const vid = desc.vendorId ?? 0;
      const pid = desc.productId ?? 0;
      if (vid === 0 && pid === 0) continue;

      const isTarget = isTargetGm333(vid, pid);
      const isVendor = isTargetVendor(vid);
      const isMouseUsage = desc.usagePage === 0x01 && (desc.usage === 0x02 || desc.usage === 0x01);
      const isNameMouse = /mouse|gaming|gm333|pointer/i.test(desc.product || '');

      // Filter strictly to target vendor/device or pointing devices to avoid noise
      if (!isTarget && !isVendor && !isMouseUsage && !isNameMouse) continue;

      const vidHex = formatHex4(vid);
      const pidHex = formatHex4(pid);
      const iface = typeof desc.interface === 'number' ? desc.interface : -1;
      const up = typeof desc.usagePage === 'number' ? desc.usagePage : -1;
      const key = `${vidHex}:${pidHex}:IF${iface}:UP${up}`;
      if (seen.has(key)) continue;
      seen.add(key);

      discovered.push({
        id: `nodehid-${vidHex}-${pidHex}-${iface}-${i}`,
        vid,
        pid,
        vidHex,
        pidHex,
        productName:
          desc.product?.trim() ||
          (isTarget ? 'ANT Esports GM333 Gaming Mouse' : `USB HID Mouse (${vidHex}:${pidHex})`),
        manufacturer:
          desc.manufacturer?.trim() ||
          (isVendor ? 'ANT Esports / Instant Microelectronics (0x30FA)' : `USB Vendor 0x${vidHex}`),
        interfaceNumber: desc.interface,
        usagePage: desc.usagePage,
        usage: desc.usage,
        devicePath: desc.path,
        transportSource: 'node-hid',
        isTargetDevice: isTarget,
        isTargetVendor: isVendor,
        opened: false,
        collections:
          typeof desc.usagePage === 'number'
            ? [
                {
                  usagePage: desc.usagePage,
                  usage: desc.usage ?? 0,
                  inputReportsCount: 0,
                  outputReportsCount: 0,
                  featureReportsCount: 0,
                },
              ]
            : [],
        rawInstanceId: desc.path,
        detectedAt: new Date().toISOString(),
      });
    }

    return {
      status: {
        available: true,
        library: 'node-hid',
        version,
        deviceCount: totalCount,
        error: null,
      },
      devices: discovered,
      note: `node-hid inspected ${totalCount} HID descriptor(s); matched ${discovered.length} pointing/target interface(s).`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      status: {
        available: false,
        library: 'node-hid',
        version,
        deviceCount: 0,
        error: msg,
      },
      devices: [],
      note: `node-hid enumeration failed: ${msg}`,
    };
  }
}
