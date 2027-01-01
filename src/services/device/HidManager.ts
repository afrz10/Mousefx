import type { DetectedHardwareDevice, HidLibraryStatus } from '../../types/mousefx';
import {
  isElectronBridgeAvailable,
  isWebHidAvailable,
  type NavigatorWithHid,
} from './UsbScanner';

export async function queryHidLibraryStatus(): Promise<HidLibraryStatus> {
  if (isElectronBridgeAvailable() && window.mousefxIPC?.getHidStatus) {
    try {
      return await window.mousefxIPC.getHidStatus();
    } catch (err) {
      return {
        available: false,
        library: 'node-hid',
        version: null,
        deviceCount: 0,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return {
    available: false,
    library: 'none',
    version: null,
    deviceCount: 0,
    error: isWebHidAvailable()
      ? 'Native node-hid requires Electron desktop runtime; WebHID available in browser.'
      : 'Native node-hid requires Electron desktop runtime.',
  };
}

/**
 * Registers WebHID hotplug listeners with guaranteed cleanup.
 */
export function subscribeHidHotplug(
  onChange: (eventType: 'connect' | 'disconnect') => void
): () => void {
  if (!isWebHidAvailable()) {
    return () => {};
  }

  const nav = navigator as NavigatorWithHid;
  if (!nav.hid || typeof nav.hid.addEventListener !== 'function') {
    return () => {};
  }

  const handleConnect = () => onChange('connect');
  const handleDisconnect = () => onChange('disconnect');

  try {
    nav.hid.addEventListener('connect', handleConnect);
    nav.hid.addEventListener('disconnect', handleDisconnect);
  } catch {
    return () => {};
  }

  return () => {
    try {
      nav.hid?.removeEventListener('connect', handleConnect);
      nav.hid?.removeEventListener('disconnect', handleDisconnect);
    } catch {
      // safe cleanup
    }
  };
}

export function formatHidCollectionSummary(device: DetectedHardwareDevice): string {
  if (device.collections && device.collections.length > 0) {
    return device.collections
      .map(
        (c) =>
          `UP 0x${c.usagePage.toString(16).toUpperCase()} / U 0x${c.usage
            .toString(16)
            .toUpperCase()} (In:${c.inputReportsCount} Out:${c.outputReportsCount} Feat:${c.featureReportsCount})`
      )
      .join(' · ');
  }
  if (typeof device.interfaceNumber === 'number') {
    const up =
      typeof device.usagePage === 'number'
        ? ` · UP 0x${device.usagePage.toString(16).toUpperCase()}`
        : '';
    return `Interface MI_${String(device.interfaceNumber).padStart(2, '0')}${up}`;
  }
  return device.rawInstanceId || 'Standard OS HID Enumeration';
}
