import React, { useEffect, useState } from 'react';
import {
  Gauge,
  Info,
  Lock,
  RotateCcw,
  Save,
} from 'lucide-react';
import type {
  AppEventLevel,
  ClickLabSessionMetrics,
  DpiStageConfig,
  MouseProfile,
} from '../types/mousefx';
import { ANT_ESPORTS_GM333_SPEC } from '../services/device/DeviceProtocol';
import {
  canToggleDpiStage,
  clampDpiValue,
  cloneDpiStages,
  createPublishedDpiStages,
  MAX_DPI,
  MIN_DPI,
} from '../services/dpi/DPIManager';

interface DpiPerformancePageProps {
  activeProfile: MouseProfile;
  clickLabMetrics: ClickLabSessionMetrics;
  onSaveDpiToProfile: (stages: DpiStageConfig[], activeStageIndex: number) => Promise<void>;
  onToast: (level: AppEventLevel, title: string, description?: string) => void;
}

export const DpiPerformancePage: React.FC<DpiPerformancePageProps> = ({
  activeProfile,
  clickLabMetrics,
  onSaveDpiToProfile,
  onToast,
}) => {
  const [stages, setStages] = useState<DpiStageConfig[]>(() =>
    cloneDpiStages(activeProfile.dpiStages)
  );
  const [activeIdx, setActiveIdx] = useState(activeProfile.activeDpiStageIndex);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setStages(cloneDpiStages(activeProfile.dpiStages));
    setActiveIdx(activeProfile.activeDpiStageIndex);
    setDirty(false);
  }, [activeProfile.id]);

  const activeStage = stages[activeIdx] || stages[0];

  const handleDpiChange = (idx: number, raw: number) => {
    const dpi = clampDpiValue(raw);
    setStages((prev) => prev.map((s, i) => (i === idx ? { ...s, dpi } : s)));
    setDirty(true);
  };

  const handleColorChange = (idx: number, hex: string) => {
    setStages((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, colorHex: hex.toUpperCase() } : s))
    );
    setDirty(true);
  };

  const handleToggleStage = (idx: number) => {
    const check = canToggleDpiStage(stages, idx, activeIdx);
    if (!check.allowed) {
      onToast('warning', 'Cannot Disable Stage', check.reason);
      return;
    }
    setStages((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, enabled: !s.enabled } : s))
    );
    setDirty(true);
  };

  const handleSetActive = (idx: number) => {
    if (!stages[idx]?.enabled) {
      setStages((prev) =>
        prev.map((s, i) => (i === idx ? { ...s, enabled: true } : s))
      );
    }
    setActiveIdx(idx);
    setDirty(true);
  };

  const handleReset = () => {
    setStages(createPublishedDpiStages());
    setActiveIdx(1); // 1600 DPI
    setDirty(true);
    onToast('info', 'Reset to Published Baseline', 'Restored 1000 / 1600 / 3200 / 6400 / 9600 / 12800 DPI.');
  };

  const handleSave = async () => {
    await onSaveDpiToProfile(stages, activeIdx);
    setDirty(false);
    onToast(
      'info',
      'DPI Blueprint Saved Locally',
      `Saved to "${activeProfile.name}". Hardware DPI sync awaits GM333 protocol verification.`
    );
  };

  return (
    <div className="space-y-5 mfx-page-enter">
      {/* Header Status */}
      <section className="mfx-card p-4 lg:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-semibold text-zinc-100">
              Published 6-Stage Baseline · Hardware Sync Pending Verification
            </div>
            <p className="text-zinc-400 mt-0.5 max-w-2xl leading-relaxed">
              ANT Esports advertises six DPI levels (1000, 1600, 3200, 6400, 9600, 12800 DPI) and 1000 Hz polling. Edits below are saved in your local profile blueprint without transmitting unverified register writes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={handleReset} className="mfx-btn mfx-btn-secondary">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Published Defaults</span>
          </button>
          <button type="button" onClick={handleSave} className="mfx-btn mfx-btn-primary">
            <Save className="w-3.5 h-3.5" />
            <span>{dirty ? 'Save DPI Profile*' : 'Save DPI Profile'}</span>
          </button>
        </div>
      </section>

      {/* Active DPI Stage Hero & Read-Only Performance Info */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 mfx-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400 font-medium">Active Profile Stage</span>
            <span className="text-[10.5px] font-mono text-zinc-500">
              STAGE {activeIdx + 1} OF {stages.length}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className="w-4 h-12 rounded-full shrink-0"
              style={{ background: activeStage?.colorHex || 'var(--accent)' }}
            />
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-semibold font-mono tabular-nums text-zinc-100">
                  {activeStage?.dpi ?? 1600}
                </span>
                <span className="text-sm font-mono text-zinc-500">DPI</span>
              </div>
              <div className="text-xs text-zinc-500 mt-1">
                Configured target in <span className="text-zinc-300">{activeProfile.name}</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.06] text-[11.5px] text-zinc-500 flex items-center gap-2">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Use the physical DPI button on the GM333 to switch hardware DPI until protocol writes are verified.</span>
          </div>
        </div>

        <div className="lg:col-span-7 mfx-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="mfx-panel p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Published Polling</span>
              <Lock className="w-3 h-3 text-zinc-600" />
            </div>
            <div className="mt-3">
              <div className="text-2xl font-semibold font-mono tabular-nums text-zinc-100">
                {ANT_ESPORTS_GM333_SPEC.pollingRateHzPublished} <span className="text-xs text-zinc-500">Hz</span>
              </div>
              <div className="text-[11px] text-zinc-500 mt-1">Read-only specification</div>
            </div>
          </div>

          <div className="mfx-panel p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Measured Cadence</span>
              <Gauge className="w-3.5 h-3.5 text-zinc-500" />
            </div>
            <div className="mt-3">
              <div className="text-2xl font-semibold font-mono tabular-nums text-zinc-100">
                {clickLabMetrics.estimatedPollingHz > 0 ? clickLabMetrics.estimatedPollingHz : '—'}{' '}
                <span className="text-xs text-zinc-500">Hz</span>
              </div>
              <div className="text-[11px] text-zinc-500 mt-1">
                {clickLabMetrics.estimatedPollingHz > 0
                  ? 'From Click Lab pointer events'
                  : 'Run Click Lab to sample'}
              </div>
            </div>
          </div>

          <div className="mfx-panel p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Sensitivity Note</span>
            </div>
            <div className="mt-3 space-y-1">
              <div className="text-xs font-medium text-zinc-200">OS-Controlled Speed</div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Windows pointer speed and Enhance Pointer Precision are managed in Windows Settings, not overridden by MOUSEFX.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6 DPI Stage Cards */}
      <section className="mfx-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">Six DPI Stages</h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Range: {MIN_DPI}–{MAX_DPI} DPI (100 DPI increments). Click a stage header to mark as active blueprint stage.
            </p>
          </div>
          <span className="text-xs font-mono text-zinc-500">
            {stages.filter((s) => s.enabled).length} ENABLED
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {stages.map((s, idx) => {
            const isActive = idx === activeIdx;
            const barPct = Math.round(((s.dpi - MIN_DPI) / (MAX_DPI - MIN_DPI)) * 100);
            return (
              <div
                key={s.stage}
                className={`p-4 rounded-xl border space-y-3 transition-colors ${
                  isActive
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                    : s.enabled
                    ? 'border-white/[0.06] bg-[#161820]'
                    : 'border-white/[0.04] bg-[#101116] opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleSetActive(idx)}
                    className="flex items-center gap-2 text-xs font-semibold text-zinc-100 cursor-pointer"
                  >
                    <span className="font-mono text-zinc-400">S{s.stage}</span>
                    {isActive && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-zinc-100">
                        ACTIVE
                      </span>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <label className="w-5 h-5 rounded-md border border-white/15 overflow-hidden cursor-pointer block">
                      <input
                        type="color"
                        aria-label={`Stage ${s.stage} indicator color`}
                        value={s.colorHex}
                        onChange={(e) => handleColorChange(idx, e.target.value)}
                        className="sr-only"
                      />
                      <span className="block w-full h-full" style={{ background: s.colorHex }} />
                    </label>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={s.enabled}
                      aria-label={`Toggle stage ${s.stage}`}
                      data-checked={s.enabled}
                      onClick={() => handleToggleStage(idx)}
                      className="mfx-toggle"
                    >
                      <span className="mfx-toggle-thumb" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={MIN_DPI}
                    max={MAX_DPI}
                    step={100}
                    disabled={!s.enabled}
                    aria-label={`Stage ${s.stage} DPI value`}
                    value={s.dpi}
                    onChange={(e) => handleDpiChange(idx, Number(e.target.value))}
                    className="mfx-input w-28 font-mono font-semibold text-sm py-1.5"
                  />
                  <span className="text-xs font-mono text-zinc-500">DPI</span>
                </div>

                <div className="space-y-1.5">
                  <input
                    type="range"
                    min={MIN_DPI}
                    max={MAX_DPI}
                    step={100}
                    disabled={!s.enabled}
                    aria-label={`Stage ${s.stage} DPI slider`}
                    value={s.dpi}
                    onChange={(e) => handleDpiChange(idx, Number(e.target.value))}
                    className="mfx-slider"
                  />
                  <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(4, barPct)}%`,
                        background: s.colorHex,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
