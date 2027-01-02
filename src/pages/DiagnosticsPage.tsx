import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  FileText,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type {
  AppEventLevel,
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
} from '../types/mousefx';
import {
  formatDiagnosticReportAsText,
  generateDiagnosticReport,
} from '../services/diagnostics/DiagnosticsManager';
import { gm333Driver } from '../services/device/GM333Driver';
import { checkConfigIntegrity } from '../services/storage/StorageManager';
import { formatTimestampShort, triggerFileDownload } from '../utils/download';

interface DiagnosticsPageProps {
  connectionState: DeviceConnectionState;
  devices: DetectedHardwareDevice[];
  targetDevice: DetectedHardwareDevice | null;
  hidStatus: HidLibraryStatus;
  probeResult: Gm333ProbeResult | null;
  configDump: Gm333ConfigDumpResult | null;
  osPointerObserved: boolean;
  lastScanTimestamp: string | null;
  clickLabTelemetry: ClickLabSessionMetrics;
  scanNotes: string[];
  profiles: MouseProfile[];
  activeProfileId: string;
  settings: AppSettings;
  storagePath: string;
  eventLogs: AppLogEntry[];
  isScanning: boolean;
  onScanDevices: () => void;
  onToast: (level: AppEventLevel, title: string, description?: string) => void;
}

export const DiagnosticsPage: React.FC<DiagnosticsPageProps> = ({
  connectionState,
  devices,
  targetDevice,
  hidStatus,
  probeResult,
  configDump,
  osPointerObserved,
  lastScanTimestamp,
  clickLabTelemetry,
  scanNotes,
  profiles,
  activeProfileId,
  settings,
  storagePath,
  eventLogs,
  isScanning,
  onScanDevices,
  onToast,
}) => {
  const [report, setReport] = useState<DiagnosticReport | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState<'txt' | 'json' | 'events' | 'errors'>('txt');
  const [copied, setCopied] = useState(false);

  const rebuildReport = async (notify = false) => {
    setIsGenerating(true);
    try {
      const snap = await generateDiagnosticReport({
        connectionState,
        devices,
        targetDevice,
        hidStatus,
        gm333Probe: probeResult,
        gm333ConfigDump: configDump,
        osPointerObserved,
        lastScanTimestamp,
        clickLabTelemetry,
        scanNotes,
        profiles,
        activeProfileId,
        settings,
        storagePath,
        eventLogs,
      });
      setReport(snap);
      if (notify) {
        onToast('success', 'Diagnostic Report Generated', `Report ${snap.reportId} is ready for export.`);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    rebuildReport(false);
  }, [connectionState, devices.length, lastScanTimestamp, profiles.length, activeProfileId, probeResult, configDump]);

  const handleTestConnection = () => {
    const res = gm333Driver.probeDevice(targetDevice);
    onToast(res.status === 'read_only_success' ? 'success' : 'info', res.title, res.message);
  };

  const handleCheckConfig = () => {
    const res = checkConfigIntegrity({ profiles, activeProfileId, settings });
    if (res.ok) {
      onToast('success', 'Configuration Healthy', `All ${profiles.length} profile(s) and settings passed integrity validation.`);
    } else {
      onToast('warning', 'Configuration Issues Found', res.issues.join(' '));
    }
  };

  const handleExportTxt = () => {
    if (!report) return;
    triggerFileDownload(
      `mousefx-diagnostics-${report.reportId.toLowerCase()}.txt`,
      formatDiagnosticReportAsText(report),
      'text/plain;charset=utf-8'
    );
    onToast('success', 'Exported TXT Report', `${report.reportId}.txt downloaded.`);
  };

  const handleExportJson = () => {
    if (!report) return;
    triggerFileDownload(
      `mousefx-diagnostics-${report.reportId.toLowerCase()}.json`,
      JSON.stringify(report, null, 2),
      'application/json;charset=utf-8'
    );
    onToast('success', 'Exported JSON Report', `${report.reportId}.json downloaded.`);
  };

  const handleCopy = async () => {
    if (!report) return;
    const text =
      activeTab === 'json'
        ? JSON.stringify(report, null, 2)
        : formatDiagnosticReportAsText(report);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('error', 'Clipboard Unavailable', 'Unable to copy report text automatically.');
    }
  };

  const errorEntries = eventLogs.filter((e) => e.level === 'error');

  return (
    <div className="space-y-5 mfx-page-enter">
      {/* Tools Toolbar */}
      <section className="mfx-card p-5 space-y-3.5">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">Diagnostic Tools</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Real collected runtime data. Excludes passwords, tokens, and personal files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onScanDevices}
            disabled={isScanning}
            className="mfx-btn mfx-btn-secondary"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>Scan Device</span>
          </button>
          <button type="button" onClick={handleTestConnection} className="mfx-btn mfx-btn-secondary">
            <Wrench className="w-3.5 h-3.5" />
            <span>Test Connection</span>
          </button>
          <button type="button" onClick={handleCheckConfig} className="mfx-btn mfx-btn-secondary">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Check Config</span>
          </button>
          <button
            type="button"
            onClick={() => rebuildReport(true)}
            disabled={isGenerating}
            className="mfx-btn mfx-btn-secondary"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Generate Report</span>
          </button>
          <button type="button" onClick={handleExportTxt} disabled={!report} className="mfx-btn mfx-btn-secondary">
            <Download className="w-3.5 h-3.5" />
            <span>Export TXT</span>
          </button>
          <button type="button" onClick={handleExportJson} disabled={!report} className="mfx-btn mfx-btn-primary">
            <FileJson className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
        </div>
      </section>

      {/* Live Environment Grid */}
      {report && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="mfx-card p-4 space-y-1">
            <div className="text-zinc-500">Application</div>
            <div className="font-semibold font-mono text-zinc-100">
              {report.applicationName} v{report.applicationVersion}
            </div>
            <div className="text-[11px] text-zinc-500 truncate">{report.runtimeBridge}</div>
          </div>

          <div className="mfx-card p-4 space-y-1">
            <div className="text-zinc-500">OS / Platform</div>
            <div className="font-semibold font-mono text-zinc-100">
              {report.hostEnvironment.platform} ({report.hostEnvironment.arch})
            </div>
            <div className="text-[11px] font-mono text-zinc-500 truncate">
              {report.hostEnvironment.osRelease}
            </div>
          </div>

          <div className="mfx-card p-4 space-y-1">
            <div className="text-zinc-500">Electron / Node.js</div>
            <div className="font-semibold font-mono text-zinc-100 truncate">
              E: {report.hostEnvironment.electronVersion}
            </div>
            <div className="text-[11px] font-mono text-zinc-500 truncate">
              N: {report.hostEnvironment.nodeVersion}
            </div>
          </div>

          <div className="mfx-card p-4 space-y-1">
            <div className="text-zinc-500">HID Library</div>
            <div className="font-semibold text-zinc-100">
              {report.hidLibraryStatus.available
                ? `node-hid v${report.hidLibraryStatus.version}`
                : 'Inactive'}
            </div>
            <div className="text-[11px] text-zinc-500">
              {report.hidLibraryStatus.available
                ? `${report.hidLibraryStatus.deviceCount} interface(s)`
                : 'Electron required'}
            </div>
          </div>
        </section>
      )}

      {/* Security Checks */}
      {report && (
        <section className="mfx-card p-5 space-y-3">
          <h3 className="text-sm font-semibold text-zinc-100">Security &amp; Config Integrity</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {report.securityAudit.map((chk) => (
              <div key={chk.id} className="mfx-panel p-3 flex items-start gap-2.5">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    chk.passed ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                />
                <div>
                  <div className="font-medium text-zinc-200">{chk.label}</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5 leading-relaxed">
                    {chk.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Report / Events / Error Logs Viewer */}
      <section className="mfx-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#0b0c10] border border-white/[0.07]">
            {(
              [
                { id: 'txt', label: 'Report (TXT)' },
                { id: 'json', label: 'Report (JSON)' },
                { id: 'events', label: `Events (${eventLogs.length})` },
                { id: 'errors', label: `Errors (${errorEntries.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[#1b1e28] text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {(activeTab === 'txt' || activeTab === 'json') && (
            <button type="button" onClick={handleCopy} className="mfx-btn mfx-btn-secondary py-1.5">
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>

        {activeTab === 'txt' && report && (
          <pre className="rounded-xl bg-[#08090c] border border-white/[0.06] p-4 text-[11.5px] font-mono text-zinc-300 max-h-[380px] overflow-auto leading-relaxed">
            {formatDiagnosticReportAsText(report)}
          </pre>
        )}

        {activeTab === 'json' && report && (
          <pre className="rounded-xl bg-[#08090c] border border-white/[0.06] p-4 text-[11.5px] font-mono text-zinc-300 max-h-[380px] overflow-auto leading-relaxed">
            {JSON.stringify(report, null, 2)}
          </pre>
        )}

        {activeTab === 'events' && (
          <div className="rounded-xl border border-white/[0.06] max-h-[360px] overflow-auto divide-y divide-white/[0.05] text-xs">
            {eventLogs.length === 0 ? (
              <div className="p-6 text-center text-zinc-500">No events recorded yet.</div>
            ) : (
              eventLogs.map((e) => (
                <div key={e.id} className="px-4 py-2.5 flex items-start justify-between gap-4">
                  <div>
                    <span className="font-medium text-zinc-200">{e.title}</span>
                    <span className="ml-2 text-[10.5px] font-mono text-zinc-500 uppercase">
                      {e.category}
                    </span>
                    <p className="text-zinc-500 mt-0.5">{e.detail}</p>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500 shrink-0">
                    {formatTimestampShort(e.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'errors' && (
          <div className="rounded-xl border border-white/[0.06] max-h-[360px] overflow-auto divide-y divide-white/[0.05] text-xs">
            {errorEntries.length === 0 ? (
              <div className="p-6 text-center text-emerald-400/90">
                No errors logged in this session.
              </div>
            ) : (
              errorEntries.map((e) => (
                <div key={e.id} className="px-4 py-2.5 flex items-start justify-between gap-4">
                  <div>
                    <span className="font-medium text-red-300">{e.title}</span>
                    <p className="text-zinc-400 mt-0.5">{e.detail}</p>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500 shrink-0">
                    {formatTimestampShort(e.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
};
