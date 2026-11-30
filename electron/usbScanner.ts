import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { DetectedHardwareDevice } from '../src/types/mousefx';
import {
  formatHex4,
  isTargetGm333,
  isTargetVendor,
} from '../src/services/deviceCompatibility';

const execFileAsync = promisify(execFile);

interface WindowsPnpRecord {
  FriendlyName?: string;
  InstanceId?: string;
  Status?: string;
  Class?: string;
}

/**
 * Performs a real, non-faked read-only scan of connected USB / HID pointing devices
 * on the host operating system (Windows 10/11 PnP or Linux sysfs).
 */
export async function scanHostUsbDevices(
  transportLabel: 'electron-ipc' | 'host-usb-bridge'
): Promise<{
  devices: DetectedHardwareDevice[];
  platform: string;
  method: string;
  note: string;
}> {
  const platform = os.platform();

  // Windows 10 / 11 Read-Only PnP Enumeration (No elevation required)
  if (platform === 'win32') {
    try {
      const psScript =
        "Get-PnpDevice -PresentOnly -Class 'Mouse','HIDClass' -ErrorAction SilentlyContinue | Select-Object FriendlyName,InstanceId,Status,Class | ConvertTo-Json -Compress";
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', psScript],
        { timeout: 4500, windowsHide: true }
      );

      const trimmed = stdout.trim();
      if (!trimmed) {
        return {
          devices: [],
          platform,
          method: 'Windows Get-PnpDevice (win32)',
          note: 'Windows PnP query completed with 0 matching Mouse/HID records.',
        };
      }

      const parsed = JSON.parse(trimmed) as WindowsPnpRecord | WindowsPnpRecord[];
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const discovered = new Map<string, DetectedHardwareDevice>();

      list.forEach((rec, idx) => {
        const instanceId = rec.InstanceId || '';
        const match = /VID_([0-9A-Fa-f]{4})&PID_([0-9A-Fa-f]{4})/i.exec(instanceId);
        if (!match) return;

        const vidHex = match[1].toUpperCase();
        const pidHex = match[2].toUpperCase();
        const vid = parseInt(vidHex, 16);
        const pid = parseInt(pidHex, 16);

        const isMouseOrTarget =
          rec.Class === 'Mouse' ||
          isTargetVendor(vid) ||
          /mouse|gaming|pointer|gm333/i.test(rec.FriendlyName || '');

        if (!isMouseOrTarget) return;

        const key = `${vidHex}:${pidHex}`;
        if (!discovered.has(key)) {
          discovered.set(key, {
            id: `${transportLabel}-${vidHex}-${pidHex}-${idx}`,
            vid,
            pid,
            vidHex,
            pidHex,
            productName: isTargetGm333(vid, pid)
              ? 'ANT Esports GM333 Gaming Mouse'
              : rec.FriendlyName || `USB HID Device (${vidHex}:${pidHex})`,
            manufacturer: isTargetVendor(vid)
              ? 'ANT Esports / Instant Microelectronics (0x30FA)'
              : `USB Vendor 0x${vidHex}`,
            transportSource: transportLabel,
            isTargetDevice: isTargetGm333(vid, pid),
            isTargetVendor: isTargetVendor(vid),
            opened: false,
            collections: [],
            rawInstanceId: instanceId,
            detectedAt: new Date().toISOString(),
          });
        }
      });

      const devices = Array.from(discovered.values());
      return {
        devices,
        platform,
        method: 'Windows Get-PnpDevice (HIDClass/Mouse)',
        note: `Windows PnP bus inspected (${devices.length} USB pointing device(s) matched).`,
      };
    } catch (err) {
      return {
        devices: [],
        platform,
        method: 'Windows Get-PnpDevice',
        note: `Windows PnP query unavailable: ${
          err instanceof Error ? err.message : String(err)
        }`,
      };
    }
  }

  // Linux sysfs USB inspection (/sys/bus/usb/devices)
  if (platform === 'linux') {
    const sysUsbPath = '/sys/bus/usb/devices';
    const discovered: DetectedHardwareDevice[] = [];
    try {
      if (fs.existsSync(sysUsbPath)) {
        const entries = fs.readdirSync(sysUsbPath);
        entries.forEach((entry, idx) => {
          const dir = path.join(sysUsbPath, entry);
          const vidPath = path.join(dir, 'idVendor');
          const pidPath = path.join(dir, 'idProduct');
          if (fs.existsSync(vidPath) && fs.existsSync(pidPath)) {
            const vidRaw = fs.readFileSync(vidPath, 'utf8').trim();
            const pidRaw = fs.readFileSync(pidPath, 'utf8').trim();
            const vid = parseInt(vidRaw, 16);
            const pid = parseInt(pidRaw, 16);
            if (!Number.isNaN(vid) && !Number.isNaN(pid) && vid !== 0x1d6b) {
              const productPath = path.join(dir, 'product');
              const mfgPath = path.join(dir, 'manufacturer');
              const productName = fs.existsSync(productPath)
                ? fs.readFileSync(productPath, 'utf8').trim()
                : `USB Device (${formatHex4(vid)}:${formatHex4(pid)})`;
              const manufacturer = fs.existsSync(mfgPath)
                ? fs.readFileSync(mfgPath, 'utf8').trim()
                : `USB Vendor 0x${formatHex4(vid)}`;

              discovered.push({
                id: `${transportLabel}-${formatHex4(vid)}-${formatHex4(pid)}-${idx}`,
                vid,
                pid,
                vidHex: formatHex4(vid),
                pidHex: formatHex4(pid),
                productName,
                manufacturer,
                transportSource: transportLabel,
                isTargetDevice: isTargetGm333(vid, pid),
                isTargetVendor: isTargetVendor(vid),
                opened: false,
                collections: [],
                rawInstanceId: entry,
                detectedAt: new Date().toISOString(),
              });
            }
          }
        });
      }
    } catch {
      // Containerized environment with restricted sysfs
    }

    return {
      devices: discovered,
      platform,
      method: 'Linux sysfs (/sys/bus/usb/devices)',
      note:
        discovered.length > 0
          ? `Enumerated ${discovered.length} USB device(s) from sysfs.`
          : 'No local USB devices exposed in container sysfs. Run on Windows 10/11 or authorize via WebHID.',
    };
  }

  return {
    devices: [],
    platform,
    method: `Host OS Probe (${platform})`,
    note: 'Host OS probe completed with 0 direct USB descriptors.',
  };
}
