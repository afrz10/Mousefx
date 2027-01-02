import fs from 'fs';
import path from 'path';
import type {
  Gm333ConfigDumpResult,
  Gm333InterfaceInfo,
  Gm333LiveRgbRequest,
  Gm333LiveRgbResult,
  Gm333ProbeResult,
} from '../../src/types/mousefx';
import {
  getNativeLedModeLabel,
  GM333_CONFIG_REPORT_ID,
  GM333_CONFIG_REPORT_LEN,
  GM333_CONFIG_USAGE_PAGE,
  TARGET_PID,
  TARGET_VID,
} from '../../src/services/device/DeviceProtocol';

interface NodeHidDeviceInfo {
  vendorId: number;
  productId: number;
  path?: string;
  interface?: number;
  usagePage?: number;
  usage?: number;
  product?: string;
}

interface NodeHidInstance {
  sendFeatureReport: (data: number[]) => number;
  getFeatureReport: (reportId: number, length: number) => number[];
  getCollections?: () => Array<{
    usagePage?: number;
    usage?: number;
    featureReports?: Array<{ reportId?: number; byteLength?: number }>;
  }>;
  close: () => void;
}

interface NodeHidLib {
  devices: (vid?: number, pid?: number) => NodeHidDeviceInfo[];
  HID: new (devicePath: string, options?: { nonExclusive?: boolean }) => NodeHidInstance;
}

const POLLING_BY_BITS: Record<number, number> = {
  0: 1000,
  1: 500,
  3: 250,
  7: 125,
};

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toHex(bytes: number[] | Uint8Array): string {
  return Array.from(bytes)
    .map((b) => (b & 0xff).toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
}

function loadNodeHidLib(): { lib: NodeHidLib | null; error?: string } {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const lib = require('node-hid') as NodeHidLib;
    if (!lib || typeof lib.devices !== 'function' || typeof lib.HID !== 'function') {
      return { lib: null, error: 'node-hid module loaded without devices()/HID exports.' };
    }
    return { lib };
  } catch (err) {
    return { lib: null, error: err instanceof Error ? err.message : String(err) };
  }
}

function listGm333Interfaces(lib: NodeHidLib): Gm333InterfaceInfo[] {
  const all = lib.devices(TARGET_VID, TARGET_PID) || [];
  return all
    .filter((d) => typeof d.path === 'string' && d.path.length > 0)
    .map((d) => {
      const usagePage = d.usagePage ?? 0;
      const iface = d.interface ?? -1;
      const isVendor = usagePage === GM333_CONFIG_USAGE_PAGE;
      return {
        path: d.path as string,
        interfaceNumber: iface,
        usagePage,
        usage: d.usage ?? 0,
        product: d.product?.trim() || 'ANT Esports GM333',
        hasReportId7: isVendor,
        isConfigCandidate: isVendor && (iface === 1 || iface === -1),
      };
    });
}

function pickConfigInterface(interfaces: Gm333InterfaceInfo[]): Gm333InterfaceInfo | null {
  // Prefer exact usagePage 0xFF01 on interface 1, then any 0xFF01 endpoint
  return (
    interfaces.find((i) => i.usagePage === GM333_CONFIG_USAGE_PAGE && i.interfaceNumber === 1) ||
    interfaces.find((i) => i.usagePage === GM333_CONFIG_USAGE_PAGE) ||
    null
  );
}

function openNonExclusive(lib: NodeHidLib, devicePath: string): NodeHidInstance {
  try {
    return new lib.HID(devicePath, { nonExclusive: true });
  } catch {
    return new lib.HID(devicePath);
  }
}

function isValidStatusSignature(buf: number[]): boolean {
  return (
    Array.isArray(buf) &&
    buf.length >= GM333_CONFIG_REPORT_LEN &&
    buf[0] === GM333_CONFIG_REPORT_ID &&
    buf[3] === 0x09 &&
    buf[5] === 0x00
  );
}

function decodeStatus(buf: number[]): {
  pollingRateHz: number | null;
  activeProfileIndex: number | null;
  liveLedModeId: number | null;
} {
  if (!isValidStatusSignature(buf)) {
    return { pollingRateHz: null, activeProfileIndex: null, liveLedModeId: null };
  }
  const b6 = buf[6] & 0xff;
  const b7 = buf[7] & 0xff;
  const pollBits = (b6 >> 5) & 0x07;
  const pollingRateHz = POLLING_BY_BITS[pollBits] ?? null;
  const activeProfileIndex = (b6 >> 2) & 0x03;
  const liveLedModeId = (b7 >> 4) & 0x0f;
  return { pollingRateHz, activeProfileIndex, liveLedModeId };
}

/**
 * Pure read-only status probe on GM333 (0x30FA:0x1440, usagePage 0xFF01).
 * Sends zero outbound reports.
 */
export function probeGm333Status(): Gm333ProbeResult {
  const { lib, error } = loadNodeHidLib();
  if (!lib) {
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
      message: 'node-hid library unavailable in this runtime.',
      error,
    };
  }

  let interfaces: Gm333InterfaceInfo[] = [];
  try {
    interfaces = listGm333Interfaces(lib);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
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
      message: `Failed enumerating 0x30FA:0x1440 interfaces: ${msg}`,
      error: msg,
    };
  }

  if (interfaces.length === 0) {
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
      message: 'No 0x30FA:0x1440 HID interfaces found. Ensure GM333 is plugged in.',
    };
  }

  const candidate = pickConfigInterface(interfaces);
  if (!candidate) {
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
      allInterfaces: interfaces,
      message: `Found ${interfaces.length} GM333 interface(s), but none exposed vendor config usagePage 0xFF01. Export Diagnostics to review interface list.`,
    };
  }

  let handle: NodeHidInstance | null = null;
  try {
    handle = openNonExclusive(lib, candidate.path);
    const reply = handle.getFeatureReport(GM333_CONFIG_REPORT_ID, GM333_CONFIG_REPORT_LEN);
    const verified = isValidStatusSignature(reply);
    const decoded = decodeStatus(reply);
    return {
      ok: verified,
      verifiedSignature: verified,
      interfacePath: candidate.path,
      interfaceNumber: candidate.interfaceNumber,
      usagePage: candidate.usagePage,
      statusReplyHex: toHex(reply),
      pollingRateHz: decoded.pollingRateHz,
      activeProfileIndex: decoded.activeProfileIndex,
      liveLedModeId: decoded.liveLedModeId,
      liveLedModeLabel: getNativeLedModeLabel(decoded.liveLedModeId),
      allInterfaces: interfaces,
      message: verified
        ? `Instant A825 protocol verified on MI_0${candidate.interfaceNumber} (0xFF01). Live LED mode: ${getNativeLedModeLabel(decoded.liveLedModeId)}.`
        : `Unexpected status reply (${toHex(reply)}). Hardware writes remain blocked for safety.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      verifiedSignature: false,
      interfacePath: candidate.path,
      interfaceNumber: candidate.interfaceNumber,
      usagePage: candidate.usagePage,
      statusReplyHex: null,
      pollingRateHz: null,
      activeProfileIndex: null,
      liveLedModeId: null,
      liveLedModeLabel: null,
      allInterfaces: interfaces,
      message: `Unable to read Report ID 7 on 0xFF01: ${msg}`,
      error: msg,
    };
  } finally {
    try {
      handle?.close();
    } catch {
      // safe close
    }
  }
}

/**
 * Pure read-only dump of 0x00..0x7F using command 0x18 0x05 ONLY (never sends 0x03 write).
 * Saves an automatic backup JSON inside userDataDir/backups/.
 */
export async function readGm333ConfigBackup(userDataDir: string): Promise<Gm333ConfigDumpResult> {
  const probe = probeGm333Status();
  if (!probe.verifiedSignature || !probe.interfacePath) {
    return {
      ok: false,
      backupPath: null,
      headerHex: null,
      headerValid: false,
      configHex: null,
      decoded: null,
      message: probe.message,
      error: probe.error,
    };
  }

  const { lib, error } = loadNodeHidLib();
  if (!lib) {
    return {
      ok: false,
      backupPath: null,
      headerHex: null,
      headerValid: false,
      configHex: null,
      decoded: null,
      message: 'node-hid unavailable.',
      error,
    };
  }

  let handle: NodeHidInstance | null = null;
  try {
    handle = openNonExclusive(lib, probe.interfacePath);

    const readByte = async (addr: number): Promise<number> => {
      const base = addr & ~7;
      const off = addr & 7;
      handle!.sendFeatureReport([
        GM333_CONFIG_REPORT_ID,
        0x18,
        0x05,
        off,
        base & 0xff,
        (base >> 8) & 0xff,
        0x00,
        0x07,
      ]);
      await sleepMs(4);
      const reply = handle!.getFeatureReport(GM333_CONFIG_REPORT_ID, GM333_CONFIG_REPORT_LEN);
      if (!isValidStatusSignature(reply)) {
        throw new Error(`Unexpected read reply at 0x${addr.toString(16)}: ${toHex(reply)}`);
      }
      return reply[1] & 0xff;
    };

    const endPage = async () => {
      handle!.sendFeatureReport([GM333_CONFIG_REPORT_ID, 0x18, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
      await sleepMs(2);
    };

    // Discard first stale primer page per protocol documentation
    for (let a = 0; a < 8; a++) await readByte(a);
    await endPage();

    // Pure read of 0x00..0x7F (128 bytes)
    const dump: number[] = [];
    for (let base = 0; base < 0x80; base += 8) {
      for (let off = 0; off < 8; off++) {
        dump.push(await readByte(base + off));
      }
      await endPage();
    }

    const header = dump.slice(0, 8);
    const headerValid =
      header[0] === 0x5a &&
      header[2] === 0xa5 &&
      header[3] === 0x40 &&
      header[4] === 0x14 &&
      header[5] === 0xfa &&
      header[6] === 0x30;

    const b1c = dump[0x1c] ?? 0;
    const b33 = dump[0x33] ?? 0;
    let ledModeId: number | null = null;
    if ((b1c & 0x07) === 7) ledModeId = 13;
    else if (b1c === 0x99) ledModeId = 12;
    else if (b1c & 0x80) ledModeId = ((b1c >> 4) & 0x07) | ((b33 & 0x80) ? 8 : 0);

    const pollByte = dump[0x1e] ?? 0xff;
    const pollingRateHz = POLLING_BY_BITS[pollByte] ?? null;
    const activeDpiStage =
      dump[0x18] >= 0x18 && dump[0x18] <= 0x1d ? dump[0x18] - 0x18 + 1 : null;
    const dpiMask = dump[0x19] & 0x3f;
    const brightnessNibble = (dump[0x3f] >> 4) & 0x0f;
    const fireTimeMs = dump[0x1a] | (dump[0x1b] << 8);

    // Save read-only backup JSON to userData/backups
    const backupDir = path.join(userDataDir, 'backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `gm333-read-backup-${stamp}.json`);
    fs.writeFileSync(
      backupPath,
      JSON.stringify(
        {
          format: 'mousefx-gm333-readonly-dump-v1',
          vid: '30FA',
          pid: '1440',
          capturedAt: new Date().toISOString(),
          statusReplyHex: probe.statusReplyHex,
          headerHex: toHex(header),
          headerValid,
          range: '0x000-0x07F',
          dataHex: toHex(dump),
        },
        null,
        2
      ),
      'utf8'
    );

    return {
      ok: true,
      backupPath,
      headerHex: toHex(header),
      headerValid,
      configHex: toHex(dump.slice(0x08, 0x40)),
      decoded: {
        pollingRateHz,
        activeDpiStage,
        dpiEnabledMaskHex: `0x${dpiMask.toString(16).toUpperCase().padStart(2, '0')}`,
        ledModeId,
        ledModeLabel: getNativeLedModeLabel(ledModeId),
        brightnessNibble,
        fireTimeMs,
      },
      message: headerValid
        ? `Read-only dump saved and header verified (5A .. A5 40 14 FA 30). Backup: ${path.basename(backupPath)}`
        : `Read-only dump saved, but page 0 header (${toHex(header)}) differed from reference A825 layout. Persistent writes stay locked.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      backupPath: null,
      headerHex: null,
      headerValid: false,
      configHex: null,
      decoded: null,
      message: `Read-only config dump failed: ${msg}`,
      error: msg,
    };
  } finally {
    try {
      handle?.close();
    } catch {
      // safe close
    }
  }
}

/**
 * Applies VOLATILE RAM lighting only (0x13 / 0x14).
 * Zero flash writes, zero EEPROM wear, resets to onboard defaults on power cycle.
 * Refuses to transmit unless Report ID 7 status signature matches Instant A825.
 * Verifies mode change by reading GET_REPORT status byte 7 back.
 */
export async function applyGm333LiveRamRgb(
  req: Gm333LiveRgbRequest
): Promise<Gm333LiveRgbResult> {
  const modeId = Math.floor(Number(req?.modeId));
  if (!Number.isInteger(modeId) || modeId < 0 || modeId > 13) {
    return {
      ok: false,
      executedOnHardware: false,
      verifiedReadback: false,
      requestedModeId: modeId,
      reportedModeId: null,
      statusReplyHex: null,
      packetsSent: 0,
      message: 'Invalid LED mode ID (expected integer 0–13).',
    };
  }

  const speed = Math.max(0, Math.min(5, Math.round(Number(req.speed) || 0)));
  const brightness = Math.max(0, Math.min(4, Math.round(Number(req.brightness) || 0)));
  const r4 = Math.max(0, Math.min(15, Math.round(Math.max(0, Math.min(255, Number(req.r) || 0)) / 17)));
  const g4 = Math.max(0, Math.min(15, Math.round(Math.max(0, Math.min(255, Number(req.g) || 0)) / 17)));
  const b4 = Math.max(0, Math.min(15, Math.round(Math.max(0, Math.min(255, Number(req.b) || 0)) / 17)));

  // Hard gate: verify hardware interface & Instant A825 status signature first
  const probe = probeGm333Status();
  if (!probe.verifiedSignature || !probe.interfacePath) {
    return {
      ok: false,
      executedOnHardware: false,
      verifiedReadback: false,
      requestedModeId: modeId,
      reportedModeId: probe.liveLedModeId,
      statusReplyHex: probe.statusReplyHex,
      packetsSent: 0,
      message: `Safety gate blocked live RGB write: ${probe.message}`,
      error: probe.error,
    };
  }

  const { lib, error } = loadNodeHidLib();
  if (!lib) {
    return {
      ok: false,
      executedOnHardware: false,
      verifiedReadback: false,
      requestedModeId: modeId,
      reportedModeId: null,
      statusReplyHex: null,
      packetsSent: 0,
      message: 'node-hid unavailable.',
      error,
    };
  }

  let handle: NodeHidInstance | null = null;
  let packetsSent = 0;

  try {
    handle = openNonExclusive(lib, probe.interfacePath);

    const isSingleColorMode = modeId === 0 || modeId === 2 || modeId === 4;
    const isOff = modeId === 13 || brightness === 0;
    const effectiveMode = isOff ? 13 : modeId;

    // 1. Upload 4-bit RGB colour across slots 0..7 via volatile 0x14 packets
    if (!isOff && isSingleColorMode) {
      for (let slot = 0; slot < 8; slot++) {
        handle.sendFeatureReport([
          GM333_CONFIG_REPORT_ID,
          0x14,
          ((slot & 0x07) << 5) | g4,
          (r4 << 4) | b4,
          0x00,
          0x00,
          0x00,
          0x00,
        ]);
        packetsSent++;
        await sleepMs(2);
      }
    }

    // 2. Send volatile RAM lighting control packet (0x13)
    // Match verified Aurora real-hardware vendor-app captures:
    // - Static (mode 2): 07 13 ff a2 0b 04 03 ff -> status b7 = 2b
    // - Off   (mode 13): 07 13 ff 52 0b 03 83 ff -> status b7 = db
    const p2 = 0xff;
    const p3Bit7 = effectiveMode === 13 ? 0x00 : 0x80;
    const p3 = p3Bit7 | ((effectiveMode & 0x07) << 4) | (speed & 0x07);
    const p4 = 0x0b;
    const p5 = isOff ? 0x03 : brightness & 0x07;
    const p6 = ((effectiveMode >> 3) << 7) | 0x03;
    const pkt = [GM333_CONFIG_REPORT_ID, 0x13, p2, p3, p4, p5, p6, 0xff];

    handle.sendFeatureReport(pkt);
    packetsSent++;
    await sleepMs(6);

    // Re-send colour after mode switch so single-colour modes hold chosen RGB immediately
    if (!isOff && isSingleColorMode) {
      for (let slot = 0; slot < 8; slot++) {
        handle.sendFeatureReport([
          GM333_CONFIG_REPORT_ID,
          0x14,
          ((slot & 0x07) << 5) | g4,
          (r4 << 4) | b4,
          0x00,
          0x00,
          0x00,
          0x00,
        ]);
        packetsSent++;
        await sleepMs(2);
      }
    }

    await sleepMs(25);

    // 3. Verify by reading back live status reply byte 7 high nibble
    const afterReply = handle.getFeatureReport(GM333_CONFIG_REPORT_ID, GM333_CONFIG_REPORT_LEN);
    const afterValid = isValidStatusSignature(afterReply);
    const reportedModeId = afterValid ? (afterReply[7] >> 4) & 0x0f : null;
    const verifiedReadback = afterValid && reportedModeId === effectiveMode;

    return {
      ok: verifiedReadback,
      executedOnHardware: true,
      verifiedReadback,
      requestedModeId: effectiveMode,
      reportedModeId,
      statusReplyHex: toHex(afterReply),
      packetsSent,
      message: verifiedReadback
        ? `Applied ${getNativeLedModeLabel(effectiveMode)} to GM333 live RAM (verified readback: ${getNativeLedModeLabel(reportedModeId)}). Power cycle restores onboard default.`
        : `Sent ${packetsSent} live RAM packet(s), expected mode ${effectiveMode} (${getNativeLedModeLabel(effectiveMode)}) but mouse reported ${reportedModeId ?? 'unknown'} (${toHex(afterReply)}).`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      executedOnHardware: packetsSent > 0,
      verifiedReadback: false,
      requestedModeId: modeId,
      reportedModeId: null,
      statusReplyHex: null,
      packetsSent,
      message: `Live RAM RGB command failed: ${msg}`,
      error: msg,
    };
  } finally {
    try {
      handle?.close();
    } catch {
      // safe close
    }
  }
}
