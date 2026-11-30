import React from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  FileSearch,
  Layers,
  MousePointer,
  Palette,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Usb,
} from 'lucide-react';
import {
  ClickLabSessionMetrics,
  DetectedHardwareDevice,
  DeviceConnectionState,
  ModuleId,
  MouseProfile,
} from '../types/mousefx';
import {
  ANT_ESPORTS_GM333_SPEC,
  getCapabilityCounts,
  TARGET_PID_HEX,
  TARGET_VID_HEX,
} from '../services/deviceCompatibility';
import { describeConnectionHeadline } from '../services/diagnosticService';

interface DashboardModuleProps {
  connectionState: DeviceConnectionState;
  devices: DetectedHardwareDevice[];
  targetDevice: DetectedHardwareDevice | null;
  osPointerObserved: boolean;
  lastScanTimestamp: string | null;
  isScanning: boolean;
  activeProfile: MouseProfile;
  clickLabMetrics: ClickLabSessionMetrics;
  webHidSupported: boolean;
  electronIpcAvailable: boolean;
  statusBannerMessage: string | null;
  onScanHardware: () => void;
  onAuthorizeWebHid: () => void;
  onNavigate: (module: ModuleId) => void;
}

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  connectionState,
  devices,
  targetDevice,
  osPointerObserved,
  lastScanTimestamp,
  isScanning,
  activeProfile,
  clickLabMetrics,
  webHidSupported,
  electronIpcAvailable,
  statusBannerMessage,
  onScanHardware,
  onAuthorizeWebHid,
  onNavigate,
}) => {
  const counts = getCapabilityCounts(ANT_ESPORTS_GM333_SPEC);
  const totalClicksRecorded =
    clickLabMetrics.leftClicks +
    clickLabMetrics.rightClicks +
    clickLabMetrics.middleClicks +
    clickLabMetrics.backButtonClicks +
    clickLabMetrics.forwardButtonClicks;

  return (
    <div className="space-y-6">
      {/* Primary Hardware Identification & Connection Header Card */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">
                Target Hardware Profile
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Provisional VID {TARGET_VID_HEX} / PID {TARGET_PID_HEX}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {electronIpcAvailable
                  ? 'Electron Windows Desktop IPC'
                  : 'Host Bridge + WebHID Inspector'}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              {ANT_ESPORTS_GM333_SPEC.marketingName}
            </h1>

            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-3xl">
              {describeConnectionHeadline(connectionState, osPointerObserved)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onScanHardware}
              disabled={isScanning}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Scanning Bus...' : 'Rescan USB / HID'}</span>
            </button>

            {webHidSupported && (
              <button
                type="button"
                onClick={onAuthorizeWebHid}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Usb className="w-3.5 h-3.5" />
                <span>Inspect USB HID Device</span>
              </button>
            )}
          </div>
        </div>

        {statusBannerMessage && (
          <div className="mt-4 pt-4 border-t border-neutral-200 dark:border-[#232834] text-xs text-neutral-600 dark:text-neutral-300 flex items-center justify-between gap-4">
            <span>{statusBannerMessage}</span>
            {lastScanTimestamp && (
              <span className="font-mono tabular-nums text-neutral-400 shrink-0">
                Scan: {new Date(lastScanTimestamp).toLocaleTimeString()}
              </span>
            )}
          </div>
        )}

        {/* 4-Column Hardware & Telemetry Summary Strip */}
        <div className="mt-6 pt-6 border-t border-neutral-200 dark:border-[#232834] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              USB Target Status
            </div>
            <div className="mt-1 flex items-center gap-2">
              {targetDevice ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                    GM333 Matched (Read-Only)
                  </span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    {devices.length > 0
                      ? `${devices.length} Non-Target HID Device(s)`
                      : 'Not Enumerated on USB'}
                  </span>
                </>
              )}
            </div>
            <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-500 font-mono tabular-nums">
              Expected: VID_{TARGET_VID_HEX}&amp;PID_{TARGET_PID_HEX}
            </div>
          </div>

          <div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              Host Pointer Input
            </div>
            <div className="mt-1 flex items-center gap-2">
              <MousePointer className="w-4 h-4 text-sky-500 shrink-0" />
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {osPointerObserved ? 'Active OS Pointer Stream' : 'Awaiting Pointer Movement'}
              </span>
            </div>
            <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-500 font-mono tabular-nums">
              Session Clicks: {totalClicksRecorded} · Cadence: {clickLabMetrics.estimatedPollingHz} Hz
            </div>
          </div>

          <div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              Active Local Profile
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-500 shrink-0" />
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                {activeProfile.name}
              </span>
            </div>
            <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-500 font-mono tabular-nums">
              Stage DPI: {activeProfile.dpiStages[activeProfile.activeDpiStageIndex] || 1200} · RGB:{' '}
              {activeProfile.rgb.mode.toUpperCase()} ({activeProfile.rgb.hex})
            </div>
          </div>

          <div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              Hardware Write Lock
            </div>
            <div className="mt-1 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Enforced (Safe Read-Only)
              </span>
            </div>
            <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-500">
              Blocks unverified feature report writes
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Split: Device Identification Table & Capability Matrix Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 7 Cols: Device Identification & Enumerated Bus Table */}
        <section className="lg:col-span-7 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-[#232834]">
              <div>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  Device Identification &amp; Bus Enumeration
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Truthful hardware state without simulated or fake device responses
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('diagnostics')}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                Open Full Diagnostics
              </button>
            </div>

            {/* Target Device Specification Grid */}
            <dl className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Target Model</dt>
                <dd className="mt-1 font-semibold text-neutral-900 dark:text-neutral-100">
                  ANT Esports GM333
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Vendor ID (VID)</dt>
                <dd className="mt-1 font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                  0x{TARGET_VID_HEX} (12538)
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Product ID (PID)</dt>
                <dd className="mt-1 font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                  0x{TARGET_PID_HEX} (5184)
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Controller Family</dt>
                <dd className="mt-1 font-medium text-neutral-800 dark:text-neutral-200">
                  Instant Microelectronics
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Identification State</dt>
                <dd className="mt-1 font-medium text-amber-600 dark:text-amber-400">
                  Provisional VID/PID
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Protocol Mode</dt>
                <dd className="mt-1 font-medium text-neutral-800 dark:text-neutral-200">
                  Read-Only / Preview Safe
                </dd>
              </div>
            </dl>

            {/* Enumerated USB/HID List */}
            <div className="mt-6">
              <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                Currently Enumerated USB / HID Devices ({devices.length})
              </div>
              {devices.length === 0 ? (
                <div className="rounded-lg border border-dashed border-neutral-300 dark:border-[#2A303F] p-4 text-xs text-neutral-600 dark:text-neutral-400 space-y-1.5">
                  <div className="font-medium text-neutral-800 dark:text-neutral-200">
                    No direct USB/HID descriptors enumerated yet
                  </div>
                  <p>
                    MOUSEFX does not fabricate device presence. When testing on Windows 10/11 via
                    Electron or WebHID, connected HID mice (including VID {TARGET_VID_HEX} : PID{' '}
                    {TARGET_PID_HEX}) appear here automatically. Standard Windows pointer input is
                    ready immediately in Click Lab.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-neutral-200 dark:border-[#232834] rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-[#232834] text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-[#10131A]">
                        <th className="py-2 px-3 font-medium">Device Name</th>
                        <th className="py-2 px-3 font-medium">VID : PID</th>
                        <th className="py-2 px-3 font-medium">Source</th>
                        <th className="py-2 px-3 font-medium text-right">Match Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-[#232834]">
                      {devices.map((dev) => (
                        <tr
                          key={dev.id}
                          className="hover:bg-neutral-50 dark:hover:bg-[#191D27] transition-colors"
                        >
                          <td className="py-2.5 px-3 font-medium text-neutral-900 dark:text-neutral-100">
                            {dev.productName}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                            {dev.vidHex}:{dev.pidHex}
                          </td>
                          <td className="py-2.5 px-3 text-neutral-500 dark:text-neutral-400">
                            {dev.transportSource}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium">
                            {dev.isTargetDevice ? (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                Target GM333
                              </span>
                            ) : dev.isTargetVendor ? (
                              <span className="text-amber-600 dark:text-amber-400">
                                Same Vendor (30FA)
                              </span>
                            ) : (
                              <span className="text-neutral-500">Generic HID</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-neutral-200 dark:border-[#232834] flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Last enumeration check: {lastScanTimestamp ? new Date(lastScanTimestamp).toLocaleTimeString() : 'Pending'}</span>
            <button
              type="button"
              onClick={() => onNavigate('compatibility')}
              className="font-medium text-neutral-800 dark:text-neutral-200 hover:underline cursor-pointer"
            >
              View Compatibility Spec →
            </button>
          </div>
        </section>

        {/* Right 5 Cols: Available Functionality & Honesty Matrix */}
        <section className="lg:col-span-5 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="pb-4 border-b border-neutral-200 dark:border-[#232834]">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Available Functionality Status
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Strict separation between working software utilities and unverified hardware protocols
              </p>
            </div>

            <div className="mt-4 space-y-3.5 text-xs">
              <div className="flex items-start justify-between gap-4 pb-3 border-b border-neutral-100 dark:border-[#1E232E]">
                <div>
                  <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Verified Software &amp; Telemetry ({counts.verified} Capabilities)
                  </div>
                  <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                    Click Lab button/scroll/movement analyzer, switch bounce detection, USB VID/PID
                    identification, local profile CRUD, and diagnostic exports.
                  </p>
                </div>
                <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100 shrink-0">
                  READY
                </span>
              </div>

              <div className="flex items-start justify-between gap-4 pb-3 border-b border-neutral-100 dark:border-[#1E232E]">
                <div>
                  <div className="font-semibold text-sky-600 dark:text-sky-400">
                    Software Preview &amp; Simulation ({counts.preview_only} Capability)
                  </div>
                  <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                    RGB Studio HEX picker, RGB sliders, presets, and animated Static, Breathing,
                    Rainbow, and Wave visual previews saved locally to profiles.
                  </p>
                </div>
                <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100 shrink-0">
                  PREVIEW
                </span>
              </div>

              <div className="flex items-start justify-between gap-4 pb-3 border-b border-neutral-100 dark:border-[#1E232E]">
                <div>
                  <div className="font-semibold text-amber-600 dark:text-amber-400">
                    Protocol Verification Pending ({counts.protocol_pending} Capabilities)
                  </div>
                  <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                    Direct hardware USB feature report writes for onboard LED registers, sensor DPI
                    tables, polling interval, and EEPROM button remapping.
                  </p>
                </div>
                <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100 shrink-0">
                  LOCKED
                </span>
              </div>

              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-semibold text-neutral-500 dark:text-neutral-400">
                    Excluded by Security Architecture ({counts.unsupported} Capability)
                  </div>
                  <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                    Background keystroke logging, kernel-level filter drivers, and unverified
                    firmware flashing are permanently disabled.
                  </p>
                </div>
                <span className="font-mono tabular-nums font-semibold text-neutral-500 shrink-0">
                  BLOCKED
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-neutral-200 dark:border-[#232834] flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Architecture: Modular Driver v1</span>
            <button
              type="button"
              onClick={() => onNavigate('compatibility')}
              className="font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
            >
              Inspect All {ANT_ESPORTS_GM333_SPEC.capabilities.length} Capabilities →
            </button>
          </div>
        </section>
      </div>

      {/* Module Navigation Grid */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            Utility Modules
          </h2>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            Select a module to begin testing or configuration
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('click-lab')}
            className="text-left bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] hover:border-sky-500/60 dark:hover:border-sky-500/60 rounded-xl p-5 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-sky-500 transition-colors">
                Click Lab &amp; Movement Visualizer
              </span>
              <Activity className="w-4 h-4 text-neutral-400 group-hover:text-sky-500 transition-colors" />
            </div>
            <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
              Test Left, Right, Middle, Side Back/Forward switches, scroll wheel ticks, double-click
              debounce intervals, and live 2D cursor trajectory.
            </p>
            <div className="mt-3 text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              Verified Functional · Live OS Input
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('rgb-studio')}
            className="text-left bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] hover:border-sky-500/60 dark:hover:border-sky-500/60 rounded-xl p-5 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-sky-500 transition-colors">
                RGB Studio (Software Simulator)
              </span>
              <Palette className="w-4 h-4 text-neutral-400 group-hover:text-sky-500 transition-colors" />
            </div>
            <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
              HEX color picker, RGB channel sliders, presets, and real-time Static, Breathing,
              Rainbow, and Wave lighting previews with speed and brightness controls.
            </p>
            <div className="mt-3 text-xs font-mono tabular-nums text-sky-600 dark:text-sky-400">
              Software Preview Mode · Saves to Profile
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profiles')}
            className="text-left bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] hover:border-sky-500/60 dark:hover:border-sky-500/60 rounded-xl p-5 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-sky-500 transition-colors">
                Profile Manager
              </span>
              <Layers className="w-4 h-4 text-neutral-400 group-hover:text-sky-500 transition-colors" />
            </div>
            <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
              Create, save, rename, duplicate, delete, load, and export local GM333 configuration
              profiles with custom DPI stages and lighting presets.
            </p>
            <div className="mt-3 text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              Verified Functional · Local JSON Persistence
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('diagnostics')}
            className="text-left bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] hover:border-sky-500/60 dark:hover:border-sky-500/60 rounded-xl p-5 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-sky-500 transition-colors">
                Diagnostics &amp; Report Exporter
              </span>
              <FileSearch className="w-4 h-4 text-neutral-400 group-hover:text-sky-500 transition-colors" />
            </div>
            <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
              Inspect enumerated USB/HID endpoints, security posture checks, and export structured
              JSON or plain-text diagnostic logs for Windows testing.
            </p>
            <div className="mt-3 text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              Verified Functional · JSON &amp; TXT Export
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('compatibility')}
            className="text-left bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] hover:border-sky-500/60 dark:hover:border-sky-500/60 rounded-xl p-5 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-sky-500 transition-colors">
                Hardware Compatibility Matrix
              </span>
              <Cpu className="w-4 h-4 text-neutral-400 group-hover:text-sky-500 transition-colors" />
            </div>
            <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
              Review modular driver architecture for ANT Esports GM333 (VID 30FA / PID 1440),
              supported features, and pending protocol requirements.
            </p>
            <div className="mt-3 text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
              Target VID {TARGET_VID_HEX} · PID {TARGET_PID_HEX}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="text-left bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] hover:border-sky-500/60 dark:hover:border-sky-500/60 rounded-xl p-5 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-sky-500 transition-colors">
                Application Settings &amp; Storage
              </span>
              <Sliders className="w-4 h-4 text-neutral-400 group-hover:text-sky-500 transition-colors" />
            </div>
            <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
              Configure theme appearance, Windows startup behavior, switch bounce thresholds, local
              storage inspection, and factory reset.
            </p>
            <div className="mt-3 text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
              Local Storage &amp; Desktop Preferences
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
