import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  Usb,
} from 'lucide-react';
import type {
  AppEventLevel,
  CapabilityStatus,
  DetectedHardwareDevice,
  DeviceConnectionState,
  Gm333ConfigDumpResult,
  Gm333ProbeResult,
  HidLibraryStatus,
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
import { gm333Driver } from '../services/device/GM333Driver';
import { formatHidCollectionSummary } from '../services/device/HidManager';
import { isWebHidAvailable } from '../services/device/UsbScanner';
import { formatTimestampShort } from '../utils/download';
import { ConnectionBadge } from '../components/ui/ConnectionBadge';

interface DeviceManagerPageProps {
  connectionState: DeviceConnectionState;
  devices: DetectedHardwareDevice[];
  targetDevice: DetectedHardwareDevice | null;
  hidStatus: HidLibraryStatus;
  probeResult: Gm333ProbeResult | null;
  configDump: Gm333ConfigDumpResult | null;
  isProbing: boolean;
  isDumpingConfig: boolean;
  lastScanTimestamp: string | null;
  scanNotes: string[];
  isScanning: boolean;
  onScanDevices: () => void;
  onProbeHardware: () => Promise<Gm333ProbeResult | null>;
  onReadConfigBackup: () => Promise<Gm333ConfigDumpResult>;
  onAuthorizeWebHid: () => void;
  onToast: (level: AppEventLevel, title: string, description?: string) => void;
}

export const DeviceManagerPage: React.FC<DeviceManagerPageProps> = ({
  connectionState,
  devices,
  targetDevice,
  hidStatus,
  probeResult,
  configDump,
  isProbing,
  isDumpingConfig,
  lastScanTimestamp,
  scanNotes,
  isScanning,
  onScanDevices,
  onProbeHardware,
  onReadConfigBackup,
  onAuthorizeWebHid,
  onToast,
}) => {
  const [capFilter, setCapFilter] = useState<'all' | CapabilityStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const connInfo = describeConnectionState(connectionState, targetDevice);
  const counts = getCapabilityCounts();
  const webHidOk = isWebHidAvailable();

  const filteredCaps = ANT_ESPORTS_GM333_SPEC.capabilities.filter((cap) => {
    const matchesStatus = capFilter === 'all' || cap.status === capFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      cap.name.toLowerCase().includes(q) ||
      cap.summary.toLowerCase().includes(q) ||
      cap.technicalNotes.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const handleTestProbe = async () => {
    if (targetDevice) {
      await onProbeHardware();
      return;
    }
    const result = gm333Driver.probeDevice(targetDevice);
    onToast('info', result.title, result.message);
  };

  return (
    <div className="space-y-5 mfx-page-enter">
      {/* Device Manager Header */}
      <section className="mfx-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <ConnectionBadge state={connectionState} />
            <span className="text-[11px] font-mono text-zinc-500">
              Target: 0x{TARGET_VID_HEX}:0x{TARGET_PID_HEX} (confirmed)
            </span>
          </div>
          <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">
            {connInfo.detail} Last scan: {formatTimestampShort(lastScanTimestamp)}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleTestProbe}
            disabled={isProbing}
            className="mfx-btn mfx-btn-secondary"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{isProbing ? 'Probing...' : 'Probe Protocol'}</span>
          </button>
          <button
            type="button"
            onClick={onReadConfigBackup}
            disabled={isDumpingConfig || !targetDevice}
            className="mfx-btn mfx-btn-secondary"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{isDumpingConfig ? 'Reading...' : 'Read & Backup Config'}</span>
          </button>
          {webHidOk && (
            <button type="button" onClick={onAuthorizeWebHid} className="mfx-btn mfx-btn-secondary">
              <Usb className="w-3.5 h-3.5" />
              <span>Authorize WebHID</span>
            </button>
          )}
          <button
            type="button"
            onClick={onScanDevices}
            disabled={isScanning}
            className="mfx-btn mfx-btn-primary"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'Scanning...' : 'Refresh Devices'}</span>
          </button>
        </div>
      </section>

      {/* Instant A825 Live Probe & Config Backup Details */}
      {(probeResult || configDump) && (
        <section className="mfx-card p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-100">
              GM333 Instant A825 Protocol Status (Read-Only)
            </h3>
            {probeResult && (
              <span
                className={`text-[11px] font-mono px-2 py-0.5 rounded-full border ${
                  probeResult.verifiedSignature
                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                    : 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                }`}
              >
                {probeResult.verifiedSignature ? 'SIGNATURE OK' : 'UNVERIFIED'}
              </span>
            )}
          </div>

          {probeResult && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="mfx-panel p-3">
                <div className="text-zinc-500">Status Reply (Report 7)</div>
                <div className="font-mono text-zinc-200 mt-1 text-[11.5px]">
                  {probeResult.statusReplyHex || 'N/A'}
                </div>
              </div>
              <div className="mfx-panel p-3">
                <div className="text-zinc-500">Config Interface</div>
                <div className="font-mono text-zinc-200 mt-1">
                  {probeResult.usagePage
                    ? `MI_0${probeResult.interfaceNumber ?? '?'} / 0x${probeResult.usagePage.toString(16).toUpperCase()}`
                    : 'Not Found'}
                </div>
              </div>
              <div className="mfx-panel p-3">
                <div className="text-zinc-500">Live Polling / Profile</div>
                <div className="font-mono text-zinc-200 mt-1">
                  {probeResult.pollingRateHz ? `${probeResult.pollingRateHz} Hz` : '—'} · P
                  {probeResult.activeProfileIndex !== null ? probeResult.activeProfileIndex + 1 : '—'}
                </div>
              </div>
              <div className="mfx-panel p-3">
                <div className="text-zinc-500">Live LED Mode</div>
                <div className="text-zinc-200 font-medium mt-1 truncate">
                  {probeResult.liveLedModeLabel || '—'}
                </div>
              </div>
            </div>
          )}

          {configDump && configDump.ok && (
            <div className="mfx-panel p-3.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-zinc-200">
                  Read-Only Backup Saved ({configDump.headerValid ? 'Header Validated' : 'Header Differs'})
                </span>
                <span className="font-mono text-[11px] text-zinc-400">
                  Header: {configDump.headerHex}
                </span>
              </div>
              {configDump.decoded && (
                <div className="font-mono text-[11px] text-zinc-400">
                  Polling: {configDump.decoded.pollingRateHz ?? '?'} Hz · Active DPI Stage:{' '}
                  {configDump.decoded.activeDpiStage ?? '?'} · Mask:{' '}
                  {configDump.decoded.dpiEnabledMaskHex} · LED: {configDump.decoded.ledModeLabel}
                </div>
              )}
              {configDump.backupPath && (
                <div className="font-mono text-[10.5px] text-zinc-500 truncate">
                  Saved: {configDump.backupPath}
                </div>
              )}
            </div>
          )}

          {probeResult && probeResult.allInterfaces.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-medium text-zinc-400">
                Detected 0x30FA:0x1440 HID Interfaces ({probeResult.allInterfaces.length})
              </div>
              <div className="overflow-x-auto rounded-lg border border-white/[0.06]">
                <table className="w-full text-left border-collapse text-[11px] font-mono">
                  <thead>
                    <tr className="bg-[#0d0e13] border-b border-white/[0.06] text-zinc-500">
                      <th className="py-1.5 px-2.5 font-medium">Interface</th>
                      <th className="py-1.5 px-2.5 font-medium">Usage Page</th>
                      <th className="py-1.5 px-2.5 font-medium">Usage</th>
                      <th className="py-1.5 px-2.5 font-medium">Product</th>
                      <th className="py-1.5 px-2.5 font-medium text-right">Config Candidate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {probeResult.allInterfaces.map((iface, idx) => (
                      <tr key={`${iface.path}-${idx}`} className="hover:bg-white/[0.02]">
                        <td className="py-1.5 px-2.5 text-zinc-300">
                          {iface.interfaceNumber >= 0 ? `MI_0${iface.interfaceNumber}` : 'N/A'}
                        </td>
                        <td className="py-1.5 px-2.5 text-zinc-300">
                          0x{iface.usagePage.toString(16).toUpperCase().padStart(4, '0')}
                        </td>
                        <td className="py-1.5 px-2.5 text-zinc-400">
                          0x{iface.usage.toString(16).toUpperCase().padStart(2, '0')}
                        </td>
                        <td className="py-1.5 px-2.5 text-zinc-400 font-sans truncate max-w-[200px]">
                          {iface.product}
                        </td>
                        <td className="py-1.5 px-2.5 text-right">
                          {iface.isConfigCandidate ? (
                            <span className="text-emerald-400">YES (0xFF01)</span>
                          ) : (
                            <span className="text-zinc-500">No</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Hardware Layer Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="mfx-card p-4 space-y-1">
          <div className="text-zinc-500">node-hid Library</div>
          <div className="text-sm font-semibold text-zinc-100">
            {hidStatus.available ? `Available (v${hidStatus.version || '?'})` : 'Unavailable / Inactive'}
          </div>
          <div className="text-[11px] text-zinc-500">
            {hidStatus.available
              ? `${hidStatus.deviceCount} total OS HID interface(s) visible`
              : hidStatus.error || 'Runs inside Electron desktop runtime'}
          </div>
        </div>

        <div className="mfx-card p-4 space-y-1">
          <div className="text-zinc-500">Hardware Communication</div>
          <div className="text-sm font-semibold text-amber-300">
            Live RAM RGB · Flash Locked
          </div>
          <div className="text-[11px] text-zinc-500">
            Read-only probe + volatile RAM RGB (0x13/0x14). Persistent flash writes and unrelated USB devices stay locked.
          </div>
        </div>

        <div className="mfx-card p-4 space-y-1">
          <div className="text-zinc-500">Target Driver Module</div>
          <div className="text-sm font-semibold font-mono text-zinc-100">
            {gm333Driver.driverId}
          </div>
          <div className="text-[11px] text-zinc-500">
            {ANT_ESPORTS_GM333_SPEC.dimensionsMm} · {ANT_ESPORTS_GM333_SPEC.cableSpec}
          </div>
        </div>
      </section>

      {/* Enumerated Devices Table */}
      <section className="mfx-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Enumerated USB / HID Devices ({devices.length})
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Exact VID/PID matching and pointing-device interface filtering.
            </p>
          </div>
        </div>

        {devices.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] p-6 text-center space-y-1.5">
            <div className="text-xs font-medium text-zinc-300">No matching USB/HID devices detected</div>
            <p className="text-xs text-zinc-500 max-w-xl mx-auto leading-relaxed">
              {scanNotes[0] ||
                'Connect the ANT Esports GM333 via wired USB on Windows 10/11 and click Refresh Devices.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-white/[0.06]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0d0e13] border-b border-white/[0.06] text-zinc-500">
                  <th className="py-2.5 px-3 font-medium">Device</th>
                  <th className="py-2.5 px-3 font-medium">VID : PID</th>
                  <th className="py-2.5 px-3 font-medium">Source</th>
                  <th className="py-2.5 px-3 font-medium">Interface / Collections</th>
                  <th className="py-2.5 px-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {devices.map((dev) => (
                  <tr key={dev.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-zinc-100">{dev.productName}</div>
                      <div className="text-[11px] text-zinc-500">{dev.manufacturer}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-zinc-200 whitespace-nowrap">
                      0x{dev.vidHex} : 0x{dev.pidHex}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-zinc-400 whitespace-nowrap">
                      {dev.transportSource}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-400 max-w-xs truncate">
                      {formatHidCollectionSummary(dev)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {dev.accessError ? (
                        <span className="text-amber-400 font-medium">{dev.accessError}</span>
                      ) : dev.isTargetDevice ? (
                        <span className="text-emerald-400 font-medium">Target GM333</span>
                      ) : dev.isTargetVendor ? (
                        <span className="text-amber-400 font-medium">Vendor 0x30FA</span>
                      ) : (
                        <span className="text-zinc-500">Unsupported</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {ANT_ESPORTS_GM333_SPEC.protocolNotes.length > 0 && (
          <div className="pt-3 border-t border-white/[0.06] space-y-1">
            <div className="text-[11px] font-medium text-zinc-400">Protocol Verification Notes</div>
            <ul className="space-y-1 text-[11.5px] text-zinc-500 list-disc pl-4">
              {ANT_ESPORTS_GM333_SPEC.protocolNotes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Capability & Compatibility Matrix */}
      <section className="mfx-card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              GM333 Compatibility Matrix
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Classification of every feature as verified, preview only, protocol pending, or unsupported.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter capabilities..."
                style={{ paddingLeft: '2rem' }}
                className="mfx-input py-1.5 text-xs w-48"
              />
            </div>

            <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#0b0c10] border border-white/[0.07]">
              {(
                [
                  { id: 'all', label: `All (${ANT_ESPORTS_GM333_SPEC.capabilities.length})` },
                  { id: 'verified', label: `Verified (${counts.verified})` },
                  { id: 'preview_only', label: `Preview (${counts.preview_only})` },
                  { id: 'protocol_pending', label: `Pending (${counts.protocol_pending})` },
                  { id: 'unsupported', label: `Unsupported (${counts.unsupported})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCapFilter(tab.id)}
                  className={`px-2.5 py-1 text-[11.5px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    capFilter === tab.id
                      ? 'bg-[#1b1e28] text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-white/[0.06]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0d0e13] border-b border-white/[0.06] text-zinc-500">
                <th className="py-2.5 px-3 font-medium">Capability</th>
                <th className="py-2.5 px-3 font-medium">Classification</th>
                <th className="py-2.5 px-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filteredCaps.map((cap) => (
                <tr key={cap.id} className="align-top hover:bg-white/[0.02]">
                  <td className="py-3 px-3 font-medium text-zinc-200 whitespace-nowrap">
                    {cap.name}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {cap.status === 'verified' && (
                      <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                      </span>
                    )}
                    {cap.status === 'preview_only' && (
                      <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--accent-text)' }}>
                        <Eye className="w-3.5 h-3.5" /> Preview Only
                      </span>
                    )}
                    {cap.status === 'protocol_pending' && (
                      <span className="inline-flex items-center gap-1.5 text-amber-400 font-medium">
                        <Lock className="w-3.5 h-3.5" /> Protocol Pending
                      </span>
                    )}
                    {cap.status === 'unsupported' && (
                      <span className="inline-flex items-center gap-1.5 text-zinc-500 font-medium">
                        <ShieldAlert className="w-3.5 h-3.5" /> Unsupported
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 space-y-0.5 text-zinc-400 leading-relaxed">
                    <div className="text-zinc-200">{cap.summary}</div>
                    <div className="text-[11.5px] text-zinc-500">{cap.technicalNotes}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
