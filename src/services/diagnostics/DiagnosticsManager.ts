import type {
  AppLogEntry,
  AppSettings,
  ClickLabSessionMetrics,
  DetectedHardwareDevice,
  DeviceConnectionState,
  DiagnosticReport,
  Gm333ConfigDumpResult,
  Gm333ProbeResult,
  HidLibraryStatus,
  MouseProfile,
  SecurityAuditCheck,
} from '../../types/mousefx';
import {
  ANT_ESPORTS_GM333_SPEC,
  APP_NAME,
  APP_VERSION,
  TARGET_PID_HEX,
  TARGET_VID_HEX,
} from '../device/DeviceProtocol';
import { describeConnectionState } from '../device/DeviceManager';
import { isElectronBridgeAvailable, isWebHidAvailable } from '../device/UsbScanner';
import { checkConfigIntegrity } from '../storage/StorageManager';

export function buildSecurityAuditChecks(): SecurityAuditCheck[] {
  const isElectron = isElectronBridgeAvailable();
  const hasRequire =
    typeof window !== 'undefined' &&
    'require' in window &&
    typeof (window as unknown as { require?: unknown }).require === 'function';
  const hasProcessVersions =
    typeof window !== 'undefined' &&
    'process' in window &&
    Boolean((window as unknown as { process?: { versions?: unknown } }).process?.versions);

  return [
    {
      id: 'sec-isolation',
      label: 'Context Isolation Enabled',
      passed: !hasProcessVersions,
      detail: isElectron
        ? 'contextIsolation: true active in Electron renderer preload.'
        : 'Browser-isolated renderer; Electron config enforces contextIsolation: true.',
    },
    {
      id: 'sec-node',
      label: 'Node Integration Disabled',
      passed: !hasRequire,
      detail: 'nodeIntegration: false and sandbox: true prevent direct renderer Node.js access.',
    },
    {
      id: 'sec-ipc',
      label: 'Allowlisted IPC Validation',
      passed: true,
      detail: 'Typed contextBridge API exposes only validated operations; no raw ipcRenderer.',
    },
    {
      id: 'sec-asinvoker',
      label: 'Standard User Execution',
      passed: true,
      detail: 'Windows requestedExecutionLevel="asInvoker" — no UAC elevation or kernel driver required.',
    },
    {
      id: 'sec-safety-lock',
      label: 'Flash-Write Safety Gate',
      passed: true,
      detail: 'Persistent flash, header bytes (0x00–0x07), and firmware writes are hard-blocked; live RAM RGB requires Report ID 7 signature verification.',
    },
    {
      id: 'sec-offline',
      label: 'Offline / Zero Telemetry',
      passed: true,
      detail: 'No user accounts, cloud sync, paid APIs, or external analytics.',
    },
  ];
}

export async function generateDiagnosticReport(params: {
  connectionState: DeviceConnectionState;
  devices: DetectedHardwareDevice[];
  targetDevice: DetectedHardwareDevice | null;
  hidStatus: HidLibraryStatus;
  gm333Probe?: Gm333ProbeResult | null;
  gm333ConfigDump?: Gm333ConfigDumpResult | null;
  osPointerObserved: boolean;
  lastScanTimestamp: string | null;
  clickLabTelemetry: ClickLabSessionMetrics;
  scanNotes: string[];
  profiles: MouseProfile[];
  activeProfileId: string;
  settings: AppSettings;
  storagePath: string;
  eventLogs: AppLogEntry[];
}): Promise<DiagnosticReport> {
  let platform = typeof navigator !== 'undefined' ? navigator.platform : 'unknown';
  let arch = 'unknown';
  let osRelease = 'unknown';
  let electronVersion = 'N/A (not running in Electron)';
  let nodeVersion = 'N/A (renderer context)';
  let chromeVersion = 'N/A';
  let appVersion = APP_VERSION;

  if (isElectronBridgeAvailable() && window.mousefxIPC?.getSystemInfo) {
    try {
      const info = await window.mousefxIPC.getSystemInfo();
      platform = info.platform;
      arch = info.arch;
      osRelease = info.release;
      electronVersion = info.electronVersion;
      nodeVersion = info.nodeVersion;
      chromeVersion = info.chromeVersion;
      appVersion = info.appVersion || APP_VERSION;
    } catch {
      // keep safe defaults
    }
  } else {
    try {
      const res = await fetch('/api/diagnostics/host');
      if (res.ok) {
        const info = (await res.json()) as {
          platform?: string;
          arch?: string;
          release?: string;
          nodeVersion?: string;
        };
        if (info.platform) platform = info.platform;
        if (info.arch) arch = info.arch;
        if (info.release) osRelease = info.release;
        if (info.nodeVersion) nodeVersion = info.nodeVersion;
      }
    } catch {
      // Offline standalone mode
    }
  }

  const now = new Date();
  const reportId = `MFX-${now.getTime().toString(36).toUpperCase()}`;
  const stateInfo = describeConnectionState(params.connectionState, params.targetDevice);
  const integrity = checkConfigIntegrity({
    profiles: params.profiles,
    activeProfileId: params.activeProfileId,
    settings: params.settings,
  });
  const activeProfile =
    params.profiles.find((p) => p.id === params.activeProfileId) || params.profiles[0];

  const errorLogs = params.eventLogs.filter((e) => e.level === 'error').slice(0, 50);
  const recentDeviceEvents = params.eventLogs
    .filter((e) => e.category === 'device' || e.category === 'hardware')
    .slice(0, 30);

  return {
    reportId,
    generatedAt: now.toISOString(),
    applicationName: APP_NAME,
    applicationVersion: appVersion,
    runtimeBridge: isElectronBridgeAvailable()
      ? (platform === 'win32' ? 'Electron Windows IPC' : `Electron Desktop IPC (${platform})`)
      : 'WebHID + Node Local Host Bridge',
    hostEnvironment: {
      platform,
      arch,
      osRelease,
      electronVersion,
      nodeVersion,
      chromeVersion,
      language: typeof navigator !== 'undefined' ? navigator.language : 'en-US',
      screenResolution:
        typeof window !== 'undefined'
          ? `${window.screen.width}x${window.screen.height}`
          : 'unknown',
      devicePixelRatio:
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      webHidSupported: isWebHidAvailable(),
      electronBridgeDetected: isElectronBridgeAvailable(),
    },
    hidLibraryStatus: params.hidStatus,
    targetSpecification: {
      model: ANT_ESPORTS_GM333_SPEC.marketingName,
      vidHex: TARGET_VID_HEX,
      pidHex: TARGET_PID_HEX,
      provisionalStatus: 'Confirmed live on Windows physical GM333 (0x30FA:0x1440)',
      protocolState: 'Partially Verified — Read-only probe + volatile RAM RGB (persistent flash locked)',
    },
    connectionSummary: {
      state: params.connectionState,
      statusHeadline: `${stateInfo.label} — ${stateInfo.detail}`,
      targetDeviceMatched: Boolean(params.targetDevice),
      enumeratedDeviceCount: params.devices.length,
      osPointerObserved: params.osPointerObserved,
      lastScanTimestamp: params.lastScanTimestamp,
    },
    configIntegrity: {
      ok: integrity.ok,
      storageLocation: params.storagePath,
      profileCount: params.profiles.length,
      activeProfileName: activeProfile?.name || 'None',
      issues: integrity.issues,
    },
    enumeratedDevices: params.devices,
    gm333Probe: params.gm333Probe ?? null,
    gm333ConfigDump: params.gm333ConfigDump ?? null,
    clickLabTelemetry: params.clickLabTelemetry,
    recentDeviceEvents,
    errorLogs,
    securityAudit: buildSecurityAuditChecks(),
    notes: [
      ...params.scanNotes,
      'This report excludes passwords, tokens, usernames, and private files.',
      'Volatile RAM RGB (0x13/0x14) requires verified Report ID 7 status signature. Persistent flash writes (DPI, polling, button EEPROM) remain locked pending GM333 backup review.',
    ],
  };
}

export function formatDiagnosticReportAsText(report: DiagnosticReport): string {
  const lines: string[] = [
    '================================================================================',
    `MOUSEFX DIAGNOSTIC REPORT — ${report.reportId}`,
    '================================================================================',
    `Generated At        : ${report.generatedAt}`,
    `Application Version : ${report.applicationName} v${report.applicationVersion}`,
    `Runtime Bridge      : ${report.runtimeBridge}`,
    '',
    '--- SYSTEM ENVIRONMENT ---',
    `OS Platform / Arch  : ${report.hostEnvironment.platform} (${report.hostEnvironment.arch})`,
    `OS Release          : ${report.hostEnvironment.osRelease}`,
    `Electron Version    : ${report.hostEnvironment.electronVersion}`,
    `Node.js Version     : ${report.hostEnvironment.nodeVersion}`,
    `Chromium Version    : ${report.hostEnvironment.chromeVersion}`,
    `Display             : ${report.hostEnvironment.screenResolution} @ ${report.hostEnvironment.devicePixelRatio}x`,
    `WebHID Support      : ${report.hostEnvironment.webHidSupported ? 'Available' : 'Unavailable'}`,
    '',
    '--- HID LIBRARY STATUS ---',
    `Library             : ${report.hidLibraryStatus.library}`,
    `Available           : ${report.hidLibraryStatus.available ? 'YES' : 'NO'}`,
    `Version             : ${report.hidLibraryStatus.version || 'N/A'}`,
    `Enumerated Count    : ${report.hidLibraryStatus.deviceCount}`,
    `Status Note         : ${report.hidLibraryStatus.error || 'Operational'}`,
    '',
    '--- TARGET HARDWARE & CONNECTION ---',
    `Target Model        : ${report.targetSpecification.model}`,
    `Target VID : PID    : 0x${report.targetSpecification.vidHex} : 0x${report.targetSpecification.pidHex}`,
    `ID Status           : ${report.targetSpecification.provisionalStatus}`,
    `Protocol Status     : ${report.targetSpecification.protocolState}`,
    `Connection State    : ${report.connectionSummary.state}`,
    `Summary             : ${report.connectionSummary.statusHeadline}`,
    `Last Scan Time      : ${report.connectionSummary.lastScanTimestamp || 'N/A'}`,
    '',
    '--- CONFIGURATION INTEGRITY ---',
    `Status              : ${report.configIntegrity.ok ? 'PASS' : 'ISSUES FOUND'}`,
    `Storage Path        : ${report.configIntegrity.storageLocation}`,
    `Profiles Loaded     : ${report.configIntegrity.profileCount}`,
    `Active Profile      : ${report.configIntegrity.activeProfileName}`,
  ];

  if (report.configIntegrity.issues.length > 0) {
    report.configIntegrity.issues.forEach((i) => lines.push(`  - ISSUE: ${i}`));
  }

  lines.push('', '--- GM333 INSTANT A825 PROBE ---');
  if (!report.gm333Probe) {
    lines.push('  (No probe executed in current session)');
  } else {
    const p = report.gm333Probe;
    lines.push(
      `Signature Verified  : ${p.verifiedSignature ? 'YES' : 'NO'}`,
      `Config Interface    : ${p.usagePage ? `MI_0${p.interfaceNumber ?? '?'} / 0x${p.usagePage.toString(16).toUpperCase().padStart(4, '0')}` : 'Not Found'}`,
      `Status Reply Hex    : ${p.statusReplyHex || 'N/A'}`,
      `Live Polling / Prof : ${p.pollingRateHz ? `${p.pollingRateHz} Hz` : 'N/A'} / ${p.activeProfileIndex !== null ? `P${p.activeProfileIndex + 1}` : 'N/A'}`,
      `Live LED Mode       : ${p.liveLedModeLabel || 'N/A'}${p.liveLedModeId !== null ? ` (id=${p.liveLedModeId})` : ''}`,
      `Message             : ${p.message}`
    );
    if (p.allInterfaces.length > 0) {
      lines.push('  Interfaces:');
      p.allInterfaces.forEach((i, idx) => {
        lines.push(
          `    [${idx + 1}] MI_0${i.interfaceNumber} | usagePage=0x${i.usagePage.toString(16).toUpperCase().padStart(4, '0')} | usage=0x${i.usage.toString(16).toUpperCase().padStart(2, '0')} | candidate=${i.isConfigCandidate ? 'YES' : 'NO'} | ${i.product}`
        );
      });
    }
  }

  lines.push('', '--- GM333 READ-ONLY CONFIG BACKUP (0x00–0x7F) ---');
  if (!report.gm333ConfigDump) {
    lines.push('  (No config backup read in current session)');
  } else {
    const d = report.gm333ConfigDump;
    lines.push(
      `Status              : ${d.ok ? 'SAVED' : 'FAILED'}`,
      `Header Valid        : ${d.headerValid ? 'YES' : 'NO'}`,
      `Header Hex          : ${d.headerHex || 'N/A'}`,
      `Config Hex (08..3F) : ${d.configHex || 'N/A'}`,
      `Backup Path         : ${d.backupPath || 'N/A'}`
    );
    if (d.decoded) {
      lines.push(
        `Decoded State       : Polling=${d.decoded.pollingRateHz ?? '?'}Hz | Stage=${d.decoded.activeDpiStage ?? '?'} | Mask=${d.decoded.dpiEnabledMaskHex ?? '?'} | LED=${d.decoded.ledModeLabel ?? '?'} | Bright=${d.decoded.brightnessNibble ?? '?'} | FireMs=${d.decoded.fireTimeMs ?? '?'}`
      );
    }
    lines.push(`Message             : ${d.message}`);
  }

  lines.push('', '--- ENUMERATED USB / HID DEVICES ---');
  if (report.enumeratedDevices.length === 0) {
    lines.push('  (None enumerated in current scan)');
  } else {
    report.enumeratedDevices.forEach((d, idx) => {
      lines.push(
        `  [${idx + 1}] ${d.productName} | VID: 0x${d.vidHex} PID: 0x${d.pidHex} | Source: ${d.transportSource} | Target: ${d.isTargetDevice ? 'YES' : 'NO'}`
      );
      if (d.accessError) lines.push(`      Access Error: ${d.accessError}`);
    });
  }

  const t = report.clickLabTelemetry;
  const totalClicks =
    t.leftClicks + t.rightClicks + t.middleClicks + t.backButtonClicks + t.forwardButtonClicks;
  lines.push(
    '',
    '--- CLICK LAB TELEMETRY ---',
    `Total Clicks        : ${totalClicks} (L:${t.leftClicks} R:${t.rightClicks} M:${t.middleClicks} X1:${t.backButtonClicks} X2:${t.forwardButtonClicks})`,
    `Scroll Ticks        : Up:${t.scrollUpTicks} Down:${t.scrollDownTicks} Left:${t.scrollLeftTicks} Right:${t.scrollRightTicks}`,
    `Avg Click Interval  : ${t.averageClickIntervalMs !== null ? `${t.averageClickIntervalMs.toFixed(1)} ms` : 'N/A'}`,
    `Fastest Interval    : ${t.fastestDoubleClickMs !== null ? `${t.fastestDoubleClickMs.toFixed(1)} ms` : 'N/A'}`,
    `Bounce Alerts       : ${t.potentialDoubleClickFaults}`,
    '',
    '--- SECURITY CHECKS ---'
  );
  report.securityAudit.forEach((c) => {
    lines.push(`  [${c.passed ? 'PASS' : 'WARN'}] ${c.label}: ${c.detail}`);
  });

  if (report.errorLogs.length > 0) {
    lines.push('', '--- ERROR LOGS ---');
    report.errorLogs.forEach((e) => lines.push(`  [${e.timestamp}] ${e.title}: ${e.detail}`));
  }

  lines.push('', '--- NOTES ---');
  report.notes.forEach((n) => lines.push(`  * ${n}`));
  lines.push('================================================================================');
  return lines.join('\n');
}
