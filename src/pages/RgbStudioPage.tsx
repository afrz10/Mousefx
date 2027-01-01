import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppEventLevel,
  DetectedHardwareDevice,
  MouseProfile,
  RgbConfiguration,
  RgbEffectMode,
  RgbPreset,
} from '../types/mousefx';
import {
  applyRgbConfiguration,
  DEFAULT_RGB_CONFIG,
  isHardwareRgbControlAvailable,
  RGB_COLOR_PRESETS,
  RGB_EFFECT_MODES,
} from '../services/rgb/RGBController';
import { computeRgbFrame } from '../services/rgb/RGBPreviewEngine';
import { hexToRgb, rgbToHex } from '../utils/color';
import { Gm333Svg } from '../components/ui/Gm333Svg';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface RgbStudioPageProps {
  activeProfile: MouseProfile;
  targetDevice: DetectedHardwareDevice | null;
  rgbPresets: RgbPreset[];
  customColors: string[];
  reducedMotion: boolean;
  onSaveRgbToProfile: (config: RgbConfiguration) => Promise<void>;
  onUpdatePresets: (presets: RgbPreset[]) => Promise<void>;
  onUpdateCustomColors: (colors: string[]) => Promise<void>;
  onToast: (level: AppEventLevel, title: string, description?: string) => void;
}

export const RgbStudioPage: React.FC<RgbStudioPageProps> = ({
  activeProfile,
  targetDevice,
  rgbPresets,
  customColors,
  reducedMotion,
  onSaveRgbToProfile,
  onUpdatePresets,
  onUpdateCustomColors,
  onToast,
}) => {
  const [config, setConfig] = useState<RgbConfiguration>(activeProfile.rgb);
  const [hexInput, setHexInput] = useState(activeProfile.rgb.hex);
  const [phase, setPhase] = useState(0);
  const [newPresetName, setNewPresetName] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<RgbPreset | null>(null);
  const [activeModeTab, setActiveModeTab] = useState<'preview' | 'hardware'>('preview');

  const hwAvailable = isHardwareRgbControlAvailable(targetDevice);

  // Sync draft when switching active profile
  useEffect(() => {
    setConfig({ ...activeProfile.rgb });
    setHexInput(activeProfile.rgb.hex);
  }, [activeProfile.id]);

  // Smooth preview animation loop (paused automatically in static or reduced motion)
  useEffect(() => {
    if (config.mode === 'static' || reducedMotion) return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const angularVelocity = 0.55 + config.speed * 0.38;
      setPhase((prev) => (prev + dt * angularVelocity) % 10000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [config.mode, config.speed, reducedMotion]);

  const frame = useMemo(
    () => computeRgbFrame(config, phase, reducedMotion),
    [config, phase, reducedMotion]
  );

  const setColorRgb = (r: number, g: number, b: number) => {
    const hex = rgbToHex(r, g, b);
    setConfig((prev) => ({ ...prev, r, g, b, hex }));
    setHexInput(hex);
  };

  const handleHexChange = (val: string) => {
    setHexInput(val);
    const parsed = hexToRgb(val);
    if (parsed) {
      const norm = rgbToHex(parsed.r, parsed.g, parsed.b);
      setConfig((prev) => ({ ...prev, ...parsed, hex: norm }));
    }
  };

  const handleAddCustomColor = async () => {
    const normalized = config.hex.toUpperCase();
    if (customColors.includes(normalized)) {
      onToast('info', 'Color Already Saved', `${normalized} is already in your custom swatches.`);
      return;
    }
    const next = [...customColors, normalized].slice(-12);
    await onUpdateCustomColors(next);
    onToast('success', 'Custom Color Saved', `${normalized} added to your palette.`);
  };

  const handleRemoveCustomColor = async (hex: string) => {
    await onUpdateCustomColors(customColors.filter((c) => c !== hex));
  };

  const handleApplySettings = async () => {
    await onSaveRgbToProfile(config);
    const result = applyRgbConfiguration(config, targetDevice);
    onToast(
      result.executedOnHardware ? 'success' : 'info',
      result.title,
      result.message
    );
  };

  const handleReset = () => {
    setConfig({ ...DEFAULT_RGB_CONFIG });
    setHexInput(DEFAULT_RGB_CONFIG.hex);
    onToast('info', 'Preview Reset', 'Lighting parameters reset to default Steel Blue static preview.');
  };

  const handleSavePreset = async () => {
    const name = newPresetName.trim() || `${config.mode.toUpperCase()} ${config.hex}`;
    const now = new Date().toISOString();
    const preset: RgbPreset = {
      id: `rgb-${Date.now().toString(36)}`,
      name,
      config: { ...config },
      createdAt: now,
      updatedAt: now,
    };
    await onUpdatePresets([...rgbPresets, preset]);
    setSelectedPresetId(preset.id);
    setNewPresetName('');
    onToast('success', 'Preset Saved', `"${name}" stored locally.`);
  };

  const handleCommitRename = async (id: string) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    const next = rgbPresets.map((p) =>
      p.id === id ? { ...p, name: trimmed, updatedAt: new Date().toISOString() } : p
    );
    await onUpdatePresets(next);
    setRenamingId(null);
    onToast('success', 'Preset Renamed', `Updated preset name to "${trimmed}".`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await onUpdatePresets(rgbPresets.filter((p) => p.id !== deleteTarget.id));
    if (selectedPresetId === deleteTarget.id) setSelectedPresetId(null);
    onToast('info', 'Preset Deleted', `"${deleteTarget.name}" removed.`);
    setDeleteTarget(null);
  };

  const loadPreset = (preset: RgbPreset) => {
    setSelectedPresetId(preset.id);
    setConfig({ ...preset.config });
    setHexInput(preset.config.hex);
  };

  const supportsColor = config.mode !== 'rainbow' && config.mode !== 'wave';
  const supportsSpeed = config.mode !== 'static';

  return (
    <div className="space-y-5 mfx-page-enter">
      {/* Mode Banner: Explicit Visual Preview vs Hardware Control Mode */}
      <section className="mfx-card p-4 lg:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 rounded-lg bg-[#0b0c10] border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setActiveModeTab('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeModeTab === 'preview'
                  ? 'bg-[#1b1e28] text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Visual Preview Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveModeTab('hardware')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeModeTab === 'hardware'
                  ? 'bg-[#1b1e28] text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Hardware Control Mode</span>
            </button>
          </div>

          <span className="text-xs text-zinc-400">
            {activeModeTab === 'preview'
              ? 'Preview updates immediately and never alters physical LEDs.'
              : 'Preview Only — GM333 HID lighting commands are not yet verified.'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={handleReset} className="mfx-btn mfx-btn-secondary">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button type="button" onClick={handleApplySettings} className="mfx-btn mfx-btn-primary">
            <Save className="w-3.5 h-3.5" />
            <span>Apply (Preview Only)</span>
          </button>
        </div>
      </section>

      {activeModeTab === 'hardware' && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs text-amber-200/90 flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-amber-300">
              Hardware Control Mode Locked — Preview Only
            </div>
            <p className="text-amber-200/75 leading-relaxed">
              {hwAvailable
                ? 'Hardware lighting control is ready.'
                : 'Physical USB lighting commands for ANT Esports GM333 (provisional VID 0x30FA / PID 0x1440) have not been verified against real hardware in this build. To keep your mouse safe, MOUSEFX blocks all unverified HID feature report writes and firmware commands.'}
            </p>
          </div>
        </div>
      )}

      {/* Main Split: Controls + Live Mouse Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Lighting Controls */}
        <div className="xl:col-span-7 space-y-5">
          {/* Effects */}
          <section className="mfx-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">Lighting Effect</h3>
              <span className="text-[11px] font-mono text-zinc-500 uppercase">
                {config.mode}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {RGB_EFFECT_MODES.map((eff) => {
                const selected = config.mode === eff.id;
                return (
                  <button
                    key={eff.id}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, mode: eff.id as RgbEffectMode }))}
                    className={`p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                        : 'border-white/[0.06] bg-[#161820] hover:border-white/15'
                    }`}
                  >
                    <div className="text-xs font-semibold text-zinc-100">{eff.label}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                      {eff.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Colour Selection */}
          <section className="mfx-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">Colour Selection</h3>
              {!supportsColor && (
                <span className="text-[11px] text-zinc-500">
                  Full spectrum active in {config.mode} mode
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Swatch + HEX */}
              <div className="md:col-span-5 space-y-3">
                <div className="flex items-center gap-3">
                  <label className="w-12 h-12 rounded-xl border border-white/15 overflow-hidden cursor-pointer shrink-0 block">
                    <input
                      type="color"
                      aria-label="Pick RGB color"
                      value={config.hex}
                      onChange={(e) => handleHexChange(e.target.value)}
                      className="sr-only"
                    />
                    <span className="block w-full h-full" style={{ background: config.hex }} />
                  </label>
                  <div className="flex-1 space-y-1">
                    <label htmlFor="mfx-hex-input" className="text-[11px] text-zinc-500">
                      HEX Value
                    </label>
                    <input
                      id="mfx-hex-input"
                      type="text"
                      maxLength={7}
                      value={hexInput}
                      onChange={(e) => handleHexChange(e.target.value)}
                      className="mfx-input w-full font-mono uppercase"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddCustomColor}
                  className="mfx-btn mfx-btn-secondary w-full"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save to Custom Swatches</span>
                </button>
              </div>

              {/* RGB Inputs */}
              <div className="md:col-span-7 space-y-3">
                {(['r', 'g', 'b'] as const).map((ch) => {
                  const label = ch === 'r' ? 'Red' : ch === 'g' ? 'Green' : 'Blue';
                  return (
                    <div key={ch} className="flex items-center gap-3 text-xs">
                      <span className="w-11 text-zinc-400 font-medium">{label}</span>
                      <input
                        type="range"
                        min={0}
                        max={255}
                        aria-label={`${label} slider`}
                        value={config[ch]}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setColorRgb(
                            ch === 'r' ? v : config.r,
                            ch === 'g' ? v : config.g,
                            ch === 'b' ? v : config.b
                          );
                        }}
                        className="mfx-slider flex-1"
                      />
                      <input
                        type="number"
                        min={0}
                        max={255}
                        aria-label={`${label} numeric value`}
                        value={config[ch]}
                        onChange={(e) => {
                          const v = Math.max(0, Math.min(255, Number(e.target.value) || 0));
                          setColorRgb(
                            ch === 'r' ? v : config.r,
                            ch === 'g' ? v : config.g,
                            ch === 'b' ? v : config.b
                          );
                        }}
                        className="mfx-input w-16 text-right font-mono py-1"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Preset Swatches */}
            <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
              <div className="text-[11px] font-medium text-zinc-500">Preset Swatches</div>
              <div className="flex flex-wrap gap-2">
                {RGB_COLOR_PRESETS.map((p) => {
                  const active = config.hex.toUpperCase() === p.hex.toUpperCase();
                  return (
                    <button
                      key={p.hex}
                      type="button"
                      onClick={() => setColorRgb(p.r, p.g, p.b)}
                      className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-zinc-100'
                          : 'border-white/[0.06] bg-[#161820] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-xs border border-black/30"
                        style={{ background: p.hex }}
                      />
                      <span>{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Saved Colours */}
            <div className="pt-3 border-t border-white/[0.06] space-y-2">
              <div className="text-[11px] font-medium text-zinc-500">
                Custom Saved Colours ({customColors.length})
              </div>
              {customColors.length === 0 ? (
                <p className="text-xs text-zinc-500">No custom swatches saved yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {customColors.map((hex) => (
                    <div
                      key={hex}
                      className="inline-flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-lg bg-[#161820] border border-white/[0.06]"
                    >
                      <button
                        type="button"
                        onClick={() => handleHexChange(hex)}
                        className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-300 hover:text-white cursor-pointer"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-xs border border-white/15"
                          style={{ background: hex }}
                        />
                        <span>{hex}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomColor(hex)}
                        aria-label={`Remove ${hex}`}
                        className="p-0.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Effect Parameters */}
          <section className="mfx-card p-5 space-y-4">
            <h3 className="text-sm font-semibold text-zinc-100">Effect Parameters</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="rgb-brightness" className="text-zinc-300 font-medium">
                    Brightness
                  </label>
                  <span className="font-mono text-zinc-400">{config.brightness}%</span>
                </div>
                <input
                  id="rgb-brightness"
                  type="range"
                  min={0}
                  max={100}
                  value={config.brightness}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, brightness: Number(e.target.value) }))
                  }
                  className="mfx-slider"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="rgb-intensity" className="text-zinc-300 font-medium">
                    Effect Intensity
                  </label>
                  <span className="font-mono text-zinc-400">{config.intensity}%</span>
                </div>
                <input
                  id="rgb-intensity"
                  type="range"
                  min={10}
                  max={100}
                  value={config.intensity}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, intensity: Number(e.target.value) }))
                  }
                  className="mfx-slider"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="rgb-speed" className="text-zinc-300 font-medium">
                    Speed
                  </label>
                  <span className="font-mono text-zinc-400">
                    {supportsSpeed ? `${config.speed} / 10` : 'Static'}
                  </span>
                </div>
                <input
                  id="rgb-speed"
                  type="range"
                  min={1}
                  max={10}
                  disabled={!supportsSpeed}
                  value={config.speed}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, speed: Number(e.target.value) }))
                  }
                  className="mfx-slider"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs text-zinc-300 font-medium">Direction</span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#0b0c10] border border-white/[0.07]">
                  {(['forward', 'reverse'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      disabled={!supportsSpeed}
                      onClick={() => setConfig((prev) => ({ ...prev, direction: dir }))}
                      className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer disabled:opacity-40 ${
                        config.direction === dir
                          ? 'bg-[#1b1e28] text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {dir}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Live Mouse Preview + Preset Manager */}
        <div className="xl:col-span-5 space-y-5 flex flex-col">
          <section className="mfx-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">GM333 Live Preview</h3>
                <p className="text-[11.5px] text-zinc-500">
                  Wheel, dorsal emblem, side strips &amp; rear diffuser
                </p>
              </div>
              <span className="text-[10.5px] font-mono px-2 py-0.5 rounded-full mfx-accent-pill">
                PREVIEW ONLY
              </span>
            </div>

            <div className="rounded-xl bg-[#0a0b0f] border border-white/[0.06] py-6 px-4 flex flex-col items-center justify-center">
              <div className="w-60 h-76">
                <Gm333Svg mode="rgb" rgbFrame={frame} />
              </div>
              <div className="w-full mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>{config.mode.toUpperCase()}</span>
                <span>{config.hex}</span>
                <span>{config.brightness}% LUM</span>
                <span>{config.direction.toUpperCase()}</span>
              </div>
            </div>
          </section>

          {/* Saved RGB Presets */}
          <section className="mfx-card p-5 space-y-3.5 flex-1">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">
                RGB Presets ({rgbPresets.length})
              </h3>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                placeholder="New preset name..."
                maxLength={40}
                className="mfx-input flex-1 text-xs"
              />
              <button type="button" onClick={handleSavePreset} className="mfx-btn mfx-btn-secondary">
                <Plus className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {rgbPresets.map((preset) => {
                const isSelected = selectedPresetId === preset.id;
                const isRenaming = renamingId === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                        : 'border-white/[0.06] bg-[#161820]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadPreset(preset)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-xs border border-white/15 shrink-0"
                        style={{ background: preset.config.hex }}
                      />
                      {isRenaming ? (
                        <input
                          type="text"
                          autoFocus
                          value={renameDraft}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCommitRename(preset.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="mfx-input py-0.5 px-1.5 text-xs flex-1"
                        />
                      ) : (
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-zinc-200 truncate">
                            {preset.name}
                          </div>
                          <div className="text-[10.5px] font-mono text-zinc-500 uppercase">
                            {preset.config.mode} · {preset.config.hex} · {preset.config.brightness}%
                          </div>
                        </div>
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {isRenaming ? (
                        <button
                          type="button"
                          onClick={() => handleCommitRename(preset.id)}
                          aria-label="Confirm rename"
                          className="p-1 text-emerald-400 hover:bg-white/5 rounded cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(preset.id);
                            setRenameDraft(preset.name);
                          }}
                          aria-label={`Rename ${preset.name}`}
                          className="p-1 text-zinc-500 hover:text-zinc-200 hover:bg-white/5 rounded cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {rgbPresets.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(preset)}
                          aria-label={`Delete ${preset.name}`}
                          className="p-1 text-zinc-500 hover:text-red-400 hover:bg-white/5 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete RGB Preset?"
        description={`Remove "${deleteTarget?.name || ''}" from your local RGB presets?`}
        confirmLabel="Delete Preset"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
