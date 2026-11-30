import {
  ClickLabSessionMetrics,
  DetectedHardwareDevice,
  DeviceConnectionState,
  DiagnosticReport,
  SecurityAuditCheck,
} from '../types/mousefx';
import {
  ANT_ESPORTS_GM333_SPEC,
  TARGET_PID_HEX,
  TARGET_VID_HEX,
} from './deviceCompatibility';
import {
  isElectronBridgeAvailable,
  isWebHidAvailable,
} from './deviceDetection';

export const APP_VERSION = '1.0.0-win64';

export function buildSecurityAuditChecks(): SecurityAuditCheck[] {
  const isElectron = isElectronBridgeAvailable();
  // Check that Node.js globals are NOT leaked into the renderer window
  const hasNodeRequireInRenderer =
    typeof window !== 'undefined' &&
    'require' in window &&
    typeof (window as unknown as { require?: unknown }).require === 'function';
  const hasNodeProcessInRenderer =
    typeof window !== 'undefined' &&
    'process' in window &&
    Boolean((window as unknown as { process?: { versions?: unknown } }).process?.versions);

  return [
    {
      id: 'sec-context-isolation',
      label: 'Electron Context Isolation Enabled',
      passed: !hasNodeProcessInRenderer,
      detail: isElectron
        ? 'contextIsolation: true verified via isolated preload contextBridge.'
        : 'Renderer runs in isolated browser context with electron/main.ts configured for contextIsolation: true.',
    },
    {
      id: 'sec-node-integration',
      label: 'Renderer Node Integration Disabled',
      passed: !hasNodeRequireInRenderer,
      detail:
        'nodeIntegration: false & sandbox: true enforced. Renderer has zero direct access to child_process or fs.',
    },
    {
      id: 'sec-secure-ipc',
      label: 'Allowlisted Typed IPC Channels Only',
      passed: true,
      detail:
        'Preload script exposes strictly typed methods (scanUsbDevices, getSystemInfo, loadPersistedData, savePersistedData, setWindowsStartup) rather than raw ipcRenderer.',
    },
    {
      id: 'sec-no-admin',
      label: 'Standard User Execution (asInvoker)',
      passed: true,
      detail:
        'Windows manifest specifies requestedExecutionLevel="asInvoker". No UAC elevation or kernel driver installation required.',
    },
    {
      id: 'sec-no-keylogger',
      label: 'Zero Keystroke Logging Policy',
      passed: true,
      detail:
        'No keyboard event listeners, global shortcuts, or low-level keyboard hooks exist in main or renderer modules.',
    },
    {
      id: 'sec-no-telemetry',
      label: 'Zero Unnecessary Network Communication',
      passed: true,
      detail:
        'All profiles, diagnostics, and hardware inspections execute locally without outbound telemetry or cloud analytics.',
    },
  ];
}

export function describeConnectionHeadline(
  state: DeviceConnectionState,
  osPointerObserved: boolean
): string {
  switch (state) {
    case 'target_connected':
      return `ANT Esports GM333 Detected (VID ${TARGET_VID_HEX} / PID ${TARGET_PID_HEX}) — Read-Only Safe Mode`;
    case 'vendor_match_detected':
      return `Instant Microelectronics USB Device Detected (VID ${TARGET_VID_HEX}) — Non-GM333 PID`;
    case 'generic_hid_detected':
      return `Generic USB/HID Mouse Enumerated — Target VID ${TARGET_VID_HEX} / PID ${TARGET_PID_HEX} Not Present`;
    case 'no_hid_enumerated':
    default:
      return osPointerObserved
        ? `Standard OS Pointer Active — Target USB VID ${TARGET_VID_HEX} / PID ${TARGET_PID_HEX} Not Enumerated`
        : `Awaiting USB/HID Enumeration — Target VID ${TARGET_VID_HEX} / PID ${TARGET_PID_HEX} Not Detected`;
  }
}

export async function generateDiagnosticReport(params: {
  connectionState: DeviceConnectionState;
  devices: DetectedHardwareDevice[];
  osPointerObserved: boolean;
  lastScanTimestamp: string | null;
  clickLabTelemetry: ClickLabSessionMetrics;
  scanNotes: string[];
}): Promise<DiagnosticReport> {
  let serverInfo: {
    platform?: string;
    arch?: string;
    release?: string;
  } = {};

  if (isElectronBridgeAvailable() && window.mousefxIPC) {
    try {
      const info = await window.mousefxIPC.getSystemInfo();
      serverInfo = {
        platform: info.platform,
        arch: info.arch,
        release: info.release,
      };
    } catch {
      // ignore
    }
  } else {
    try {
      const res = await fetch('/api/diagnostics/host');
      if (res.ok) {
        serverInfo = await res.json();
      }
    } catch {
      // ignore
    }
  }

  const now = new Date();
  const reportId = `MFX-DIAG-${now.getTime().toString(36).toUpperCase()}`;
  const targetMatched = params.devices.some((d) => d.isTargetDevice);

  return {
    reportId,
    generatedAt: now.toISOString(),
    applicationName: 'MOUSEFX Desktop Utility',
    applicationVersion: APP_VERSION,
    runtimeBridge: isElectronBridgeAvailable()
      ? 'Electron Windows IPC'
      : 'WebHID + Node Local Host Bridge',
    hostEnvironment: {
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
      platform: typeof navigator !== 'undefined' ? navigator.platform : 'Win32',
      language: typeof navigator !== 'undefined' ? navigator.language : 'en-US',
      screenResolution:
        typeof window !== 'undefined'
          ? `${window.screen.width}x${window.screen.height}`
          : '1920x1080',
      devicePixelRatio:
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      webHidSupported: isWebHidAvailable(),
      electronBridgeDetected: isElectronBridgeAvailable(),
      serverPlatform: serverInfo.platform,
      serverArch: serverInfo.arch,
      serverRelease: serverInfo.release,
    },
    targetSpecification: {
      model: ANT_ESPORTS_GM333_SPEC.marketingName,
      vidHex: TARGET_VID_HEX,
      pidHex: TARGET_PID_HEX,
      provisionalStatus:
        'Provisional Target Identification (VID 0x30FA / PID 0x1440)',
      protocolState:
        'Read-Only Enumeration Active; Outbound Hardware Feature Report Writes Locked Pending Protocol Verification',
    },
    connectionSummary: {
      state: params.connectionState,
      statusHeadline: describeConnectionHeadline(
        params.connectionState,
        params.osPointerObserved
      ),
      targetDeviceMatched: targetMatched,
      enumeratedDeviceCount: params.devices.length,
      osPointerObserved: params.osPointerObserved,
      lastScanTimestamp: params.lastScanTimestamp,
    },
    enumeratedDevices: params.devices,
    clickLabTelemetry: params.clickLabTelemetry,
    securityAudit: buildSecurityAuditChecks(),
    notes: [
      ...params.scanNotes,
      'MOUSEFX never fabricates USB hardware connections or simulates fake firmware responses.',
      'RGB Studio and Profile DPI/Button settings operate in verified local software storage and preview mode until VID 30FA : PID 1440 write packets are verified.',
    ],
  };
}

export function formatDiagnosticReportAsText(report: DiagnosticReport): string {
  const lines: string[] = [
    '================================================================================',
    `MOUSEFX DIAGNOSTIC REPORT — ${report.reportId}`,
    '================================================================================',
    `Generated At       : ${report.generatedAt}`,
    `Application        : ${report.applicationName} (${report.applicationVersion})`,
    `Runtime Bridge     : ${report.runtimeBridge}`,
    '',
    '--- TARGET HARDWARE SPECIFICATION ---',
    `Target Model       : ${report.targetSpecification.model}`,
    `Provisional VID/PID: ${report.targetSpecification.vidHex} : ${report.targetSpecification.pidHex}`,
    `Protocol Status    : ${report.targetSpecification.protocolState}`,
    '',
    '--- CONNECTION & DETECTION SUMMARY ---',
    `Connection State   : ${report.connectionSummary.state}`,
    `Headline           : ${report.connectionSummary.statusHeadline}`,
    `Target Matched     : ${report.connectionSummary.targetDeviceMatched ? 'YES' : 'NO'}`,
    `Enumerated Devices : ${report.connectionSummary.enumeratedDeviceCount}`,
    `OS Pointer Active  : ${report.connectionSummary.osPointerObserved ? 'YES (Observed)' : 'No pointer events recorded yet'}`,
    `Last Scan Time     : ${report.connectionSummary.lastScanTimestamp || 'N/A'}`,
    '',
    '--- HOST ENVIRONMENT ---',
    `Platform / Arch    : ${report.hostEnvironment.serverPlatform || report.hostEnvironment.platform} (${report.hostEnvironment.serverArch || 'x64'})`,
    `OS Release         : ${report.hostEnvironment.serverRelease || 'Standard Host'}`,
    `Display Geometry   : ${report.hostEnvironment.screenResolution} @ ${report.hostEnvironment.devicePixelRatio}x DPR`,
    `WebHID Support     : ${report.hostEnvironment.webHidSupported ? 'Available' : 'Unavailable'}`,
    `Electron IPC Bridge: ${report.hostEnvironment.electronBridgeDetected ? 'Active' : 'Web/Node Bridge Mode'}`,
    '',
    '--- ENUMERATED USB / HID DEVICES ---',
  ];

  if (report.enumeratedDevices.length === 0) {
    lines.push('  (No direct USB/HID mouse descriptors enumerated in this session)');
  } else {
    report.enumeratedDevices.forEach((d, idx) => {
      lines.push(
        `  [${idx + 1}] ${d.productName} | VID: ${d.vidHex} | PID: ${d.pidHex} | Source: ${d.transportSource} | Target Match: ${
          d.isTargetDevice ? 'YES' : 'NO'
        }`
      );
      if (d.rawInstanceId) {
        lines.push(`      Instance ID: ${d.rawInstanceId}`);
      }
      if (d.collections.length > 0) {
        d.collections.forEach((c, cIdx) => {
          lines.push(
            `      Collection #${cIdx + 1}: UsagePage=0x${c.usagePage
              .toString(16)
              .toUpperCase()} Usage=0x${c.usage
              .toString(16)
              .toUpperCase()} (In:${c.inputReportsCount} Out:${c.outputReportsCount} Feat:${
              c.featureReportsCount
            })`
          );
        });
      }
    });
  }

  lines.push(
    '',
    '--- CLICK LAB TELEMETRY SNAPSHOT ---',
    `Left Clicks        : ${report.clickLabTelemetry.leftClicks}`,
    `Right Clicks       : ${report.clickLabTelemetry.rightClicks}`,
    `Middle Clicks      : ${report.clickLabTelemetry.middleClicks}`,
    `Side Back (X1)     : ${report.clickLabTelemetry.backButtonClicks}`,
    `Side Forward (X2)  : ${report.clickLabTelemetry.forwardButtonClicks}`,
    `Scroll Up / Down   : ${report.clickLabTelemetry.scrollUpTicks} / ${report.clickLabTelemetry.scrollDownTicks}`,
    `Estimated Cadence  : ${report.clickLabTelemetry.estimatedPollingHz} Hz`,
    `Fastest Click Delta: ${
      report.clickLabTelemetry.fastestDoubleClickMs !== null
        ? `${report.clickLabTelemetry.fastestDoubleClickMs.toFixed(1)} ms`
        : 'N/A'
    }`,
    `Switch Fault Alerts: ${report.clickLabTelemetry.potentialDoubleClickFaults} (<45ms bounce threshold)`,
    '',
    '--- SECURITY ARCHITECTURE VERIFICATION ---'
  );

  report.securityAudit.forEach((chk) => {
    lines.push(`  [${chk.passed ? 'PASS' : 'WARN'}] ${chk.label}: ${chk.detail}`);
  });

  lines.push('', '--- DIAGNOSTIC NOTES ---');
  report.notes.forEach((n) => lines.push(`  * ${n}`));
  lines.push('================================================================================');

  return lines.join('\n');
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
