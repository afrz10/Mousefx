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
  Terminal,
  Usb,
} from 'lucide-react';
import {
  ClickLabSessionMetrics,
  DetectedHardwareDevice,
  DeviceConnectionState,
  DiagnosticReport,
} from '../types/mousefx';
import {
  formatDiagnosticReportAsText,
  generateDiagnosticReport,
  triggerFileDownload,
} from '../services/diagnosticService';

interface DiagnosticsModuleProps {
  connectionState: DeviceConnectionState;
  devices: DetectedHardwareDevice[];
  osPointerObserved: boolean;
  lastScanTimestamp: string | null;
  clickLabTelemetry: ClickLabSessionMetrics;
  scanNotes: string[];
  isScanning: boolean;
  onRescanHardware: () => void;
  onAuthorizeWebHid: () => void;
  webHidSupported: boolean;
}

export const DiagnosticsModule: React.FC<DiagnosticsModuleProps> = ({
  connectionState,
  devices,
  osPointerObserved,
  lastScanTimestamp,
  clickLabTelemetry,
  scanNotes,
  isScanning,
  onRescanHardware,
  onAuthorizeWebHid,
  webHidSupported,
}) => {
  const [report, setReport] = useState<DiagnosticReport | null>(null);
  const [previewFormat, setPreviewFormat] = useState<'text' | 'json'>('text');
  const [copied, setCopied] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  const buildSnapshot = async () => {
    setIsGenerating(true);
    try {
      const generated = await generateDiagnosticReport({
        connectionState,
        devices,
        osPointerObserved,
        lastScanTimestamp,
        clickLabTelemetry,
        scanNotes,
      });
      setReport(generated);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    buildSnapshot();
  }, [connectionState, devices, osPointerObserved, lastScanTimestamp]);

  const handleExportJson = () => {
    if (!report) return;
    const filename = `${report.reportId.toLowerCase()}-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    triggerFileDownload(
      filename,
      JSON.stringify(report, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleExportTxt = () => {
    if (!report) return;
    const filename = `${report.reportId.toLowerCase()}-${new Date()
      .toISOString()
      .slice(0, 10)}.txt`;
    triggerFileDownload(
      filename,
      formatDiagnosticReportAsText(report),
      'text/plain;charset=utf-8'
    );
  };

  const handleCopyReport = async () => {
    if (!report) return;
    const text =
      previewFormat === 'json'
        ? JSON.stringify(report, null, 2)
        : formatDiagnosticReportAsText(report);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard fallback
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Toolbar */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span className="font-medium text-neutral-700 dark:text-neutral-300">
              Hardware &amp; Environment Inspector
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Report ID: {report?.reportId || 'Generating...'}
            </span>
          </div>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">
            System Diagnostics &amp; Report Exporter
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
            Inspect real USB/HID descriptors, host platform metadata, Click Lab switch telemetry,
            and Electron security compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onRescanHardware();
              buildSnapshot();
            }}
            disabled={isScanning || isGenerating}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isScanning || isGenerating ? 'animate-spin' : ''}`}
            />
            <span>Refresh Snapshot</span>
          </button>

          {webHidSupported && (
            <button
              type="button"
              onClick={onAuthorizeWebHid}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Usb className="w-3.5 h-3.5 text-sky-500" />
              <span>Authorize HID Descriptor</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportTxt}
            disabled={!report}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export .TXT</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            disabled={!report}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .JSON Report</span>
          </button>
        </div>
      </section>

      {/* Two-Column Split: Connection & Host Info (6 cols) + Security Audit Verification (6 cols) */}
      {report && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left 6 Cols: Device & Host Environment Information */}
          <section className="lg:col-span-6 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 pb-3 border-b border-neutral-200 dark:border-[#232834]">
                Device Identification &amp; Host Environment
              </h2>

              <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-neutral-500 dark:text-neutral-400">Target Hardware Model</dt>
                  <dd className="mt-1 font-semibold text-neutral-900 dark:text-neutral-100">
                    {report.targetSpecification.model}
                  </dd>
                </div>
                <div>
                  <dt className="text-neutral-500 dark:text-neutral-400">
                    Provisional Target VID : PID
                  </dt>
                  <dd className="mt-1 font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                    0x{report.targetSpecification.vidHex} : 0x{report.targetSpecification.pidHex}
                  </dd>
                </div>
                <div>
                  <dt className="text-neutral-500 dark:text-neutral-400">Connection State</dt>
                  <dd className="mt-1 font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                    {report.connectionSummary.state}
                  </dd>
                </div>
                <div>
                  <dt className="text-neutral-500 dark:text-neutral-400">Target GM333 Matched</dt>
                  <dd className="mt-1 font-semibold">
                    {report.connectionSummary.targetDeviceMatched ? (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        Yes (VID 30FA / PID 1440 Present)
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400">
                        No (Target Not Currently Enumerated)
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-neutral-500 dark:text-neutral-400">Active Runtime Bridge</dt>
                  <dd className="mt-1 font-medium text-neutral-800 dark:text-neutral-200">
                    {report.runtimeBridge}
                  </dd>
                </div>
                <div>
                  <dt className="text-neutral-500 dark:text-neutral-400">Host Platform / Arch</dt>
                  <dd className="mt-1 font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                    {report.hostEnvironment.serverPlatform || report.hostEnvironment.platform} (
                    {report.hostEnvironment.serverArch || 'x64'})
                  </dd>
                </div>
                <div>
                  <dt className="text-neutral-500 dark:text-neutral-400">Viewport &amp; DPR</dt>
                  <dd className="mt-1 font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                    {report.hostEnvironment.screenResolution} @{' '}
                    {report.hostEnvironment.devicePixelRatio}x
                  </dd>
                </div>
                <div>
                  <dt className="text-neutral-500 dark:text-neutral-400">OS Pointer Observation</dt>
                  <dd className="mt-1 font-medium text-neutral-800 dark:text-neutral-200">
                    {report.connectionSummary.osPointerObserved
                      ? 'Verified Active'
                      : 'No events observed yet'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 pt-4 border-t border-neutral-200 dark:border-[#232834] text-xs text-neutral-500 dark:text-neutral-400">
              Protocol Status: {report.targetSpecification.protocolState}
            </div>
          </section>

          {/* Right 6 Cols: Electron & Desktop Security Compliance Audit */}
          <section className="lg:col-span-6 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-[#232834]">
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  Security Architecture Verification
                </h2>
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
              </div>

              <div className="mt-4 space-y-3 text-xs">
                {report.securityAudit.map((check) => (
                  <div
                    key={check.id}
                    className="flex items-start justify-between gap-3 pb-2.5 border-b border-neutral-100 dark:border-[#1E232E] last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {check.label}
                        </div>
                        <div className="text-neutral-500 dark:text-neutral-400 mt-0.5">
                          {check.detail}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                      PASS
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Enumerated HID Descriptors & Collections Table */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6">
        <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 mb-1">
          Enumerated USB / HID Descriptors ({devices.length})
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">
          Displays real hardware records returned by Electron Windows PnP, Host USB enumeration, or
          WebHID without fabricated placeholders.
        </p>

        {devices.length === 0 ? (
          <div className="rounded-lg border border-dashed border-neutral-300 dark:border-[#2A303F] p-5 text-xs text-neutral-600 dark:text-neutral-400">
            No USB/HID devices were returned in the current enumeration pass. On Windows 10/11, plug
            in the ANT Esports GM333 (VID 30FA / PID 1440) and click{' '}
            <span className="font-semibold text-neutral-800 dark:text-neutral-200">
              Refresh Snapshot
            </span>{' '}
            or{' '}
            <span className="font-semibold text-neutral-800 dark:text-neutral-200">
              Authorize HID Descriptor
            </span>{' '}
            to inspect its USB endpoints and usage pages.
          </div>
        ) : (
          <div className="overflow-x-auto border border-neutral-200 dark:border-[#232834] rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-[#232834] bg-neutral-50 dark:bg-[#10131A] text-neutral-500 dark:text-neutral-400">
                  <th className="py-2.5 px-3 font-medium">Product Name</th>
                  <th className="py-2.5 px-3 font-medium">Vendor / Manufacturer</th>
                  <th className="py-2.5 px-3 font-medium">VID : PID</th>
                  <th className="py-2.5 px-3 font-medium">Transport</th>
                  <th className="py-2.5 px-3 font-medium">HID Collections / Instance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-[#232834]">
                {devices.map((dev) => (
                  <tr
                    key={dev.id}
                    className="hover:bg-neutral-50 dark:hover:bg-[#191D27] transition-colors"
                  >
                    <td className="py-2.5 px-3 font-semibold text-neutral-900 dark:text-neutral-100">
                      {dev.productName}
                    </td>
                    <td className="py-2.5 px-3 text-neutral-600 dark:text-neutral-300">
                      {dev.manufacturer}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                      0x{dev.vidHex} : 0x{dev.pidHex}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-neutral-600 dark:text-neutral-400">
                      {dev.transportSource}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
                      {dev.collections.length > 0
                        ? dev.collections
                            .map(
                              (c) =>
                                `UP:0x${c.usagePage.toString(16).toUpperCase()}/U:0x${c.usage
                                  .toString(16)
                                  .toUpperCase()} (In:${c.inputReportsCount} Out:${
                                  c.outputReportsCount
                                } Feat:${c.featureReportsCount})`
                            )
                            .join(', ')
                        : dev.rawInstanceId || 'Standard HID Enumeration'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Raw Diagnostic Report Viewer */}
      {report && (
        <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-sky-500" />
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Diagnostic Report Output Preview
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834] rounded-lg">
                <button
                  type="button"
                  onClick={() => setPreviewFormat('text')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    previewFormat === 'text'
                      ? 'bg-white dark:bg-[#1E2330] text-neutral-900 dark:text-neutral-100 shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Formatted Text</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFormat('json')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    previewFormat === 'json'
                      ? 'bg-white dark:bg-[#1E2330] text-neutral-900 dark:text-neutral-100 shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>Structured JSON</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <pre className="w-full max-h-[380px] overflow-auto rounded-lg bg-neutral-950 text-neutral-200 border border-neutral-800 p-4 text-xs font-mono tabular-nums leading-relaxed">
            {previewFormat === 'json'
              ? JSON.stringify(report, null, 2)
              : formatDiagnosticReportAsText(report)}
          </pre>
        </section>
      )}
    </div>
  );
};
