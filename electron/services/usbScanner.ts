import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import type {
  DetectedHardwareDevice,
  HardwareScanResponse,
} from '../../src/types/mousefx';
import {
  formatHex4,
  isTargetGm333,
  isTargetVendor,
} from '../../src/services/device/DeviceProtocol';
import { scanNodeHidDevices } from './hidService';

const execFileAsync = promisify(execFile);

interface WindowsPnpRecord {
  FriendlyName?: string;
  InstanceId?: string;
  Status?: string;
  Class?: string;
}

/**
 * Performs a real, non-fabricated read-only USB/HID scan across:
 * 1. node-hid (when native addon is available)
 * 2. Windows 10/11 PowerShell Get-PnpDevice (non-elevated) or Linux sysfs
 */
export async function scanHostUsbDevices(
  transportLabel: 'electron-ipc' | 'host-usb-bridge'
): Promise<HardwareScanResponse> {
  const platform = os.platform();
  const discovered = new Map<string, DetectedHardwareDevice>();
  const notes: string[] = [];
  const methods: string[] = [];

  // Layer 1: Safe read-only node-hid enumeration
  const hidScan = scanNodeHidDevices();
  if (hidScan.status.available) {
    methods.push(`node-hid v${hidScan.status.version || '?'}`);
    for (const dev of hidScan.devices) {
      const key = `${dev.vidHex}:${dev.pidHex}:IF${dev.interfaceNumber ?? 'x'}`;
      discovered.set(key, dev);
    }
  }
  notes.push(hidScan.note);

  // Layer 2: Windows 10/11 Read-Only PnP Enumeration (no admin privileges required)
  if (platform === 'win32') {
    try {
      const psScript =
        "Get-PnpDevice -PresentOnly -Class 'Mouse','HIDClass' -ErrorAction SilentlyContinue | Select-Object FriendlyName,InstanceId,Status,Class | ConvertTo-Json -Compress";
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', psScript],
        { timeout: 5000, windowsHide: true }
      );

      methods.push('Windows Get-PnpDevice');
      const trimmed = stdout.trim();
      if (trimmed) {
        const parsed = JSON.parse(trimmed) as WindowsPnpRecord | WindowsPnpRecord[];
        const list = Array.isArray(parsed) ? parsed : [parsed];

        list.forEach((rec, idx) => {
          const instanceId = rec.InstanceId || '';
          const match = /VID_([0-9A-Fa-f]{4})&PID_([0-9A-Fa-f]{4})/i.exec(instanceId);
          if (!match) return;

          const vidHex = match[1].toUpperCase();
          const pidHex = match[2].toUpperCase();
          const vid = parseInt(vidHex, 16);
          const pid = parseInt(pidHex, 16);
          const miMatch = /&MI_([0-9A-Fa-f]{2})/i.exec(instanceId);
          const ifaceNum = miMatch ? parseInt(miMatch[1], 16) : undefined;

          const isMouseOrTarget =
            rec.Class === 'Mouse' ||
            isTargetVendor(vid) ||
            /mouse|gaming|pointer|gm333/i.test(rec.FriendlyName || '');

          if (!isMouseOrTarget) return;

          const key = `${vidHex}:${pidHex}:IF${ifaceNum ?? 'x'}`;
          const existingSameVidPid = Array.from(discovered.values()).some(
            (d) => d.vidHex === vidHex && d.pidHex === pidHex && (d.interfaceNumber === ifaceNum || ifaceNum === undefined)
          );
          if (!discovered.has(key) && !existingSameVidPid) {
            const accessErr =
              rec.Status && rec.Status !== 'OK'
                ? `Windows PnP reports status: ${rec.Status}`
                : undefined;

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
              interfaceNumber: ifaceNum,
              transportSource: transportLabel,
              isTargetDevice: isTargetGm333(vid, pid),
              isTargetVendor: isTargetVendor(vid),
              opened: false,
              accessError: accessErr,
              collections: [],
              rawInstanceId: instanceId,
              detectedAt: new Date().toISOString(),
            });
          }
        });

        notes.push(`Windows PnP scan completed (${discovered.size} pointing/target interface(s) listed).`);
      } else {
        notes.push('Windows PnP query returned 0 Mouse/HID records.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      notes.push(`Windows PnP query failed: ${msg}`);
      return {
        devices: Array.from(discovered.values()),
        platform,
        method: methods.join(' + ') || 'Windows Get-PnpDevice',
        note: notes.join(' '),
        hidStatus: hidScan.status,
        error: discovered.size === 0 ? msg : undefined,
      };
    }
  } else if (platform === 'linux') {
    const sysUsbPath = '/sys/bus/usb/devices';
    methods.push('Linux sysfs');
    let sysfsCount = 0;
    try {
      if (fs.existsSync(sysUsbPath)) {
        const entries = fs.readdirSync(sysUsbPath);
        entries.forEach((entry, idx) => {
          const dir = path.join(sysUsbPath, entry);
          const vidPath = path.join(dir, 'idVendor');
          const pidPath = path.join(dir, 'idProduct');
          if (!fs.existsSync(vidPath) || !fs.existsSync(pidPath)) return;

          const vid = parseInt(fs.readFileSync(vidPath, 'utf8').trim(), 16);
          const pid = parseInt(fs.readFileSync(pidPath, 'utf8').trim(), 16);
          if (Number.isNaN(vid) || Number.isNaN(pid) || vid === 0x1d6b) return;

          sysfsCount++;
          const vidHex = formatHex4(vid);
          const pidHex = formatHex4(pid);
          const key = `${vidHex}:${pidHex}:IFx`;
          if (discovered.has(key)) return;

          const productPath = path.join(dir, 'product');
          const mfgPath = path.join(dir, 'manufacturer');
          const productName = fs.existsSync(productPath)
            ? fs.readFileSync(productPath, 'utf8').trim()
            : `USB Device (${vidHex}:${pidHex})`;
          const manufacturer = fs.existsSync(mfgPath)
            ? fs.readFileSync(mfgPath, 'utf8').trim()
            : `USB Vendor 0x${vidHex}`;

          discovered.set(key, {
            id: `${transportLabel}-${vidHex}-${pidHex}-${idx}`,
            vid,
            pid,
            vidHex,
            pidHex,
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
        });
      }
      notes.push(
        sysfsCount > 0
          ? `Linux sysfs enumerated ${sysfsCount} non-hub USB device(s).`
          : 'No USB devices exposed in host sysfs.'
      );
    } catch (err) {
      notes.push(
        `Linux sysfs inspection restricted: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  } else {
    methods.push(`OS Probe (${platform})`);
    notes.push(`Direct OS USB probe not implemented for ${platform}.`);
  }

  return {
    devices: Array.from(discovered.values()),
    platform,
    method: methods.join(' + ') || 'Read-Only OS Probe',
    note: notes.join(' '),
    hidStatus: hidScan.status,
  };
}
