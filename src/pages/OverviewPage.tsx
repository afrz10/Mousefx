import React from 'react';
import {
  Activity,
  ArrowRight,
  Cpu,
  FileSearch,
  Gauge,
  Layers,
  MousePointerClick,
  Palette,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AppLogEntry,
  DetectedHardwareDevice,
  DeviceConnectionState,
  ModuleId,
  MouseProfile,
} from '../types/mousefx';
import {
  ANT_ESPORTS_GM333_SPEC,
  TARGET_PID_HEX,
  TARGET_VID_HEX,
} from '../services/device/DeviceProtocol';
import {
  describeConnectionState,
  getCapabilityCounts,
} from '../services/device/DeviceManager';
import { formatTimestampShort } from '../utils/download';
import { ConnectionBadge } from '../components/ui/ConnectionBadge';
import { Gm333Svg } from '../components/ui/Gm333Svg';

interface OverviewPageProps {
  connectionState: DeviceConnectionState;
  devices: DetectedHardwareDevice[];
  targetDevice: DetectedHardwareDevice | null;
  profiles: MouseProfile[];
  activeProfile: MouseProfile;
  isScanning: boolean;
  lastScanTimestamp: string | null;
  eventLogs: AppLogEntry[];
  onScanDevices: () => void;
  onSelectProfile: (id: string) => void;
  onNavigate: (module: ModuleId) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  connectionState,
  devices,
  targetDevice,
  profiles,
  activeProfile,
  isScanning,
  lastScanTimestamp,
  eventLogs,
  onScanDevices,
  onSelectProfile,
  onNavigate,
}) => {
  const connInfo = describeConnectionState(connectionState, targetDevice);
  const counts = getCapabilityCounts();
  const activeStage =
    activeProfile.dpiStages[activeProfile.activeDpiStageIndex] || activeProfile.dpiStages[0];
  const enabledDpiCount = activeProfile.dpiStages.filter((s) => s.enabled).length;
  const customizedButtonsCount = activeProfile.buttonMappings.filter(
    (b) => b.actionType !== 'default' && b.assignedAction !== b.defaultActionLabel
  ).length;
  const recentLogs = eventLogs.slice(0, 6);

  return (
    <div className="space-y-5 mfx-page-enter">
      {/* Device Overview Header Panel */}
      <section className="mfx-card p-5 lg:p-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-5 min-w-0">
            <div className="hidden sm:flex w-20 h-24 rounded-xl bg-[#0c0d11] border border-white/[0.06] items-center justify-center p-2 shrink-0">
              <Gm333Svg mode="click-lab" className="w-full h-full" />
            </div>

            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <ConnectionBadge state={connectionState} />
                <span className="text-[11px] font-mono text-zinc-500">
                  Wired USB · {lastScanTimestamp ? `Scanned ${formatTimestampShort(lastScanTimestamp)}` : 'Scan pending'}
                </span>
              </div>

              <h2 className="text-xl font-semibold tracking-tight text-zinc-100 truncate">
                {targetDevice ? targetDevice.productName : ANT_ESPORTS_GM333_SPEC.marketingName}
              </h2>

              <p className="text-[13px] text-zinc-400 max-w-2xl leading-relaxed">
                {connInfo.detail}
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs">
                <span className="text-zinc-500">
                  Vendor ID:{' '}
                  <span className="font-mono text-zinc-200">
                    0x{targetDevice?.vidHex || TARGET_VID_HEX}
                  </span>{' '}
                  <span className="text-zinc-600">
                    ({targetDevice ? 'detected' : 'confirmed target'})
                  </span>
                </span>
                <span className="text-zinc-500">
                  Product ID:{' '}
                  <span className="font-mono text-zinc-200">
                    0x{targetDevice?.pidHex || TARGET_PID_HEX}
                  </span>{' '}
                  <span className="text-zinc-600">
                    ({targetDevice ? 'detected' : 'confirmed target'})
                  </span>
                </span>
                <span className="text-zinc-500">
                  Compatibility:{' '}
                  <span className="text-zinc-200 font-medium">
                    Live RAM RGB · Flash Locked
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onScanDevices}
              disabled={isScanning}
              className="mfx-btn mfx-btn-secondary"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Scanning Bus...' : 'Refresh Detection'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('diagnostics')}
              className="mfx-btn mfx-btn-primary"
            >
              <FileSearch className="w-3.5 h-3.5" />
              <span>Run Diagnostics</span>
            </button>
          </div>
        </div>
      </section>

      {/* Quick Control & Status Strip (Clear Detected vs Configured distinction) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('rgb-studio')}
          className="mfx-card p-4 text-left hover:border-white/15 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              <span>RGB Preview</span>
            </span>
            <span className="font-mono text-[10px] text-zinc-500">CONFIGURED</span>
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <span
              className="w-3.5 h-3.5 rounded-sm border border-white/15 shrink-0"
              style={{ background: activeProfile.rgb.hex }}
            />
            <span className="text-base font-semibold text-zinc-100 capitalize">
              {activeProfile.rgb.mode}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-zinc-400 font-mono">
            <span>{activeProfile.rgb.hex} · {activeProfile.rgb.brightness}%</span>
            <span className="text-zinc-500 group-hover:text-zinc-200 transition-colors">Preview →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dpi-performance')}
          className="mfx-card p-4 text-left hover:border-white/15 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5" />
              <span>DPI Profile Stage</span>
            </span>
            <span className="font-mono text-[10px] text-zinc-500">CONFIGURED</span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-xl font-semibold font-mono tabular-nums text-zinc-100">
              {activeStage?.dpi ?? 1600}
            </span>
            <span className="text-xs text-zinc-500 font-mono">DPI</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-zinc-400 font-mono">
            <span>{enabledDpiCount} / {activeProfile.dpiStages.length} stages active</span>
            <span className="text-zinc-500 group-hover:text-zinc-200 transition-colors">Edit →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('button-studio')}
          className="mfx-card p-4 text-left hover:border-white/15 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Button Blueprint</span>
            </span>
            <span className="font-mono text-[10px] text-zinc-500">LOCAL</span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-xl font-semibold font-mono tabular-nums text-zinc-100">
              {activeProfile.buttonMappings.length}
            </span>
            <span className="text-xs text-zinc-500">physical keys</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-zinc-400">
            <span>{customizedButtonsCount} non-default mapping(s)</span>
            <span className="text-zinc-500 group-hover:text-zinc-200 transition-colors font-mono">Map →</span>
          </div>
        </button>

        <div className="mfx-card p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>Active Profile</span>
            </span>
            <span className="font-mono text-[10px] text-zinc-500">STORED</span>
          </div>
          <div className="mt-2.5">
            <select
              aria-label="Select active profile"
              value={activeProfile.id}
              onChange={(e) => onSelectProfile(e.target.value)}
              className="mfx-input w-full py-1.5 text-xs font-medium"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category})
                </option>
              ))}
            </select>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500">
            <span>{profiles.length} local profile(s)</span>
            <button
              type="button"
              onClick={() => onNavigate('profiles')}
              className="hover:text-zinc-200 transition-colors cursor-pointer font-mono"
            >
              Manage →
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Split: Quick Studio Shortcuts + Capability & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Workspace Shortcuts & Hardware Detection Summary */}
        <div className="lg:col-span-7 space-y-5">
          <section className="mfx-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">Quick Access</h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Jump straight into lighting preview, button mapping, or input diagnostics.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('rgb-studio')}
                className="mfx-panel p-3.5 text-left hover:border-white/15 transition-colors cursor-pointer flex items-start justify-between gap-3 group"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-zinc-100">
                    <Palette className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                    <span>RGB Studio</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Six real-time effects, HEX/RGB picker, presets, and safe preview mode.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 shrink-0 mt-0.5 transition-colors" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('button-studio')}
                className="mfx-panel p-3.5 text-left hover:border-white/15 transition-colors cursor-pointer flex items-start justify-between gap-3 group"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-zinc-100">
                    <MousePointerClick className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                    <span>Button Studio</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Interactive 8-button GM333 map with Left-Click guard and local presets.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 shrink-0 mt-0.5 transition-colors" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('click-lab')}
                className="mfx-panel p-3.5 text-left hover:border-white/15 transition-colors cursor-pointer flex items-start justify-between gap-3 group"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-zinc-100">
                    <Activity className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                    <span>Click Lab</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Measure switches, scroll wheel ticks, intervals, and bounce chatter.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 shrink-0 mt-0.5 transition-colors" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('device-manager')}
                className="mfx-panel p-3.5 text-left hover:border-white/15 transition-colors cursor-pointer flex items-start justify-between gap-3 group"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-zinc-100">
                    <Cpu className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                    <span>Device Manager</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    {devices.length} USB/HID device(s) enumerated · Inspect VID/PID &amp; interfaces.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 shrink-0 mt-0.5 transition-colors" />
              </button>
            </div>
          </section>

          <section className="mfx-card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-zinc-100">Verification Summary</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('device-manager')}
                className="text-xs text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
              >
                View Matrix →
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="mfx-panel p-3">
                <div className="text-zinc-500">Verified</div>
                <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-emerald-400">
                  {counts.verified}
                </div>
              </div>
              <div className="mfx-panel p-3">
                <div className="text-zinc-500">Preview Only</div>
                <div className="mt-1 text-lg font-semibold font-mono tabular-nums" style={{ color: 'var(--accent-text)' }}>
                  {counts.preview_only}
                </div>
              </div>
              <div className="mfx-panel p-3">
                <div className="text-zinc-500">HW Pending</div>
                <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-amber-400">
                  {counts.protocol_pending}
                </div>
              </div>
              <div className="mfx-panel p-3">
                <div className="text-zinc-500">Unsupported</div>
                <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-zinc-400">
                  {counts.unsupported}
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs text-zinc-500 leading-relaxed">
              Volatile RAM RGB lighting (0x13/0x14) unlocks once Report ID 7 status verification succeeds on your GM333 (0x30FA:0x1440). Persistent flash writes (DPI, polling rate, onboard button EEPROM) remain locked until a read-only backup dump is reviewed.
            </p>
          </section>
        </div>

        {/* Right: Recent Activity */}
        <section className="lg:col-span-5 mfx-card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-zinc-100">Recent Activity</h3>
            <button
              type="button"
              onClick={() => onNavigate('diagnostics')}
              className="text-xs text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
            >
              All Logs →
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <div className="flex-1 flex items-center justify-center rounded-xl border border-dashed border-white/[0.08] p-6 text-xs text-zinc-500 text-center">
              No activity recorded in this session yet.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05] text-xs">
              {recentLogs.map((entry) => {
                const dotClass =
                  entry.level === 'success'
                    ? 'bg-emerald-400'
                    : entry.level === 'warning'
                    ? 'bg-amber-400'
                    : entry.level === 'error'
                    ? 'bg-red-400'
                    : 'bg-zinc-500';
                return (
                  <div key={entry.id} className="py-2.5 flex items-start gap-2.5">
                    <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${dotClass}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-zinc-200 truncate">{entry.title}</span>
                        <span className="font-mono text-[10.5px] text-zinc-500 shrink-0">
                          {formatTimestampShort(entry.timestamp)}
                        </span>
                      </div>
                      <p className="text-zinc-500 mt-0.5 line-clamp-2 leading-relaxed">
                        {entry.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
