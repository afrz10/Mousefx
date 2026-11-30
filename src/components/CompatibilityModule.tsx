import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Eye,
  Lock,
  Search,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import {
  CapabilityStatus,
  DetectedHardwareDevice,
} from '../types/mousefx';
import {
  ANT_ESPORTS_GM333_SPEC,
  getCapabilityCounts,
  TARGET_PID_HEX,
  TARGET_VID_HEX,
} from '../services/deviceCompatibility';
import { gm333ProtocolDriver } from '../services/hardwareCommunication';

interface CompatibilityModuleProps {
  devices: DetectedHardwareDevice[];
  targetDevice: DetectedHardwareDevice | null;
}

export const CompatibilityModule: React.FC<CompatibilityModuleProps> = ({
  devices,
  targetDevice,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | CapabilityStatus>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const counts = getCapabilityCounts(ANT_ESPORTS_GM333_SPEC);

  const filteredCapabilities = ANT_ESPORTS_GM333_SPEC.capabilities.filter((cap) => {
    const matchesStatus = statusFilter === 'all' || cap.status === statusFilter;
    const matchesSearch =
      searchQuery.trim() === '' ||
      cap.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cap.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cap.technicalNotes.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const renderStatusLabel = (status: CapabilityStatus) => {
    switch (status) {
      case 'verified':
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Verified Functional</span>
          </span>
        );
      case 'preview_only':
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-sky-600 dark:text-sky-400">
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>Software Preview Only</span>
          </span>
        );
      case 'protocol_pending':
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Protocol Verification Pending</span>
          </span>
        );
      case 'unsupported':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-500 dark:text-neutral-400">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>Unsupported / Excluded</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Target Device Definition */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">
                Modular Hardware Compatibility Architecture
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Driver Module: {gm333ProtocolDriver.driverId}
              </span>
            </div>
            <h1 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">
              Device Compatibility &amp; Capability Matrix
            </h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 max-w-3xl">
              Detailed hardware specification, modular driver pipeline, and explicit verification
              state for the initial target device:{' '}
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                {ANT_ESPORTS_GM333_SPEC.marketingName}
              </span>{' '}
              (Provisional VID <span className="font-mono">{TARGET_VID_HEX}</span> / PID{' '}
              <span className="font-mono">{TARGET_PID_HEX}</span>).
            </p>
          </div>

          <div className="px-4 py-2.5 rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834] text-xs font-mono tabular-nums shrink-0">
            <div className="text-neutral-500 dark:text-neutral-400">Live Match State</div>
            <div className="mt-0.5 font-semibold text-neutral-900 dark:text-neutral-100">
              {targetDevice
                ? `MATCHED (${targetDevice.vidHex}:${targetDevice.pidHex})`
                : `NOT CONNECTED (${devices.length} other HID)`}
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Split: Target Device Identification (6 cols) + Modular Driver Pipeline (6 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 6 Cols: Device Identification & Provisional Descriptor Spec */}
        <section className="lg:col-span-6 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-[#232834]">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Target Hardware Identification
              </h2>
              <Cpu className="w-4 h-4 text-sky-500" />
            </div>

            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between gap-4 pb-2 border-b border-neutral-100 dark:border-[#1E232E]">
                <dt className="text-neutral-500 dark:text-neutral-400">Target Model</dt>
                <dd className="font-semibold text-neutral-900 dark:text-neutral-100 text-right">
                  {ANT_ESPORTS_GM333_SPEC.marketingName}
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2 border-b border-neutral-100 dark:border-[#1E232E]">
                <dt className="text-neutral-500 dark:text-neutral-400">Provisional Vendor ID</dt>
                <dd className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400 text-right">
                  0x{ANT_ESPORTS_GM333_SPEC.targetVidHex} (Instant Microelectronics)
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2 border-b border-neutral-100 dark:border-[#1E232E]">
                <dt className="text-neutral-500 dark:text-neutral-400">Provisional Product ID</dt>
                <dd className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400 text-right">
                  0x{ANT_ESPORTS_GM333_SPEC.targetPidHex} (GM333 Composite HID)
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2 border-b border-neutral-100 dark:border-[#1E232E]">
                <dt className="text-neutral-500 dark:text-neutral-400">Expected USB Topology</dt>
                <dd className="text-neutral-800 dark:text-neutral-200 text-right max-w-xs">
                  {ANT_ESPORTS_GM333_SPEC.usbInterfaceExpectation}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500 dark:text-neutral-400">Protocol Write Status</dt>
                <dd className="font-mono font-semibold text-amber-600 dark:text-amber-400 text-right">
                  Read-Only Safe Mode (Unverified Writes Locked)
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-[#232834] text-xs text-neutral-500 dark:text-neutral-400">
            {ANT_ESPORTS_GM333_SPEC.safetyPolicy}
          </div>
        </section>

        {/* Right 6 Cols: Modular Compatibility Pipeline Architecture */}
        <section className="lg:col-span-6 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-[#232834]">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Modular Architecture &amp; Protocol Extension Path
              </h2>
              <Wrench className="w-4 h-4 text-sky-500" />
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834]">
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                  01. Device Detection Layer (src/services/deviceDetection.ts)
                </div>
                <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                  Enumerates connected USB/HID devices via Electron Windows PnP IPC, Host OS USB
                  Bridge, and WebHID without fabricating fake hardware records.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834]">
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                  02. Compatibility Registry (src/services/deviceCompatibility.ts)
                </div>
                <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                  Matches discovered VID/PID pairs against modular device definitions (starting with{' '}
                  <span className="font-mono">30FA:1440</span>) and resolves per-feature capability
                  gates.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834]">
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                  03. Hardware Transport Guard (src/services/hardwareCommunication.ts)
                </div>
                <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                  Isolates vendor feature-report packet assembly inside{' '}
                  <span className="font-mono">{gm333ProtocolDriver.driverId}</span>. Keeps{' '}
                  <span className="font-mono">isWriteProtocolVerified = false</span> until Windows
                  USB packet captures are validated.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Filterable Supported & Unsupported Functionality Table */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-[#232834]">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Supported, Preview &amp; Unsupported Capability Breakdown
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Filter capabilities by verification status or search technical notes
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Box */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search capabilities..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-300 dark:border-[#2A303F] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-sky-500"
              />
            </div>

            {/* Interactive Status Filter Buttons */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834] rounded-lg">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === 'all'
                    ? 'bg-white dark:bg-[#1E2433] text-neutral-900 dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                All ({ANT_ESPORTS_GM333_SPEC.capabilities.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('verified')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === 'verified'
                    ? 'bg-white dark:bg-[#1E2433] text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Verified ({counts.verified})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('preview_only')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === 'preview_only'
                    ? 'bg-white dark:bg-[#1E2433] text-sky-600 dark:text-sky-400 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Preview ({counts.preview_only})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('protocol_pending')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === 'protocol_pending'
                    ? 'bg-white dark:bg-[#1E2433] text-amber-600 dark:text-amber-400 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Protocol Pending ({counts.protocol_pending})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('unsupported')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === 'unsupported'
                    ? 'bg-white dark:bg-[#1E2433] text-neutral-900 dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Unsupported ({counts.unsupported})
              </button>
            </div>
          </div>
        </div>

        {/* Table of Capabilities */}
        <div className="mt-4 overflow-x-auto border border-neutral-200 dark:border-[#232834] rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-[#232834] bg-neutral-50 dark:bg-[#10131A] text-neutral-500 dark:text-neutral-400">
                <th className="py-2.5 px-3 font-medium">Capability Name</th>
                <th className="py-2.5 px-3 font-medium">Category</th>
                <th className="py-2.5 px-3 font-medium">Capability Status</th>
                <th className="py-2.5 px-3 font-medium">Functional Summary &amp; Engineering Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-[#232834]">
              {filteredCapabilities.map((cap) => (
                <tr
                  key={cap.id}
                  className="hover:bg-neutral-50 dark:hover:bg-[#191D27] transition-colors align-top"
                >
                  <td className="py-3 px-3 font-semibold text-neutral-900 dark:text-neutral-100 whitespace-nowrap">
                    {cap.name}
                  </td>
                  <td className="py-3 px-3 font-mono text-neutral-500 dark:text-neutral-400 uppercase whitespace-nowrap">
                    {cap.category.replace('_', ' ')}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">{renderStatusLabel(cap.status)}</td>
                  <td className="py-3 px-3 text-neutral-600 dark:text-neutral-300 space-y-1">
                    <div className="font-medium text-neutral-900 dark:text-neutral-100">
                      {cap.summary}
                    </div>
                    <div className="text-neutral-500 dark:text-neutral-400">
                      {cap.technicalNotes}
                    </div>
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
