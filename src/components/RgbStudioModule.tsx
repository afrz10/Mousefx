import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  Lock,
  Palette,
  RotateCcw,
  Save,
  Sliders,
} from 'lucide-react';
import {
  DetectedHardwareDevice,
  MouseProfile,
  RgbConfiguration,
  RgbEffectMode,
} from '../types/mousefx';
import { DEFAULT_RGB_CONFIG } from '../services/configurationStorage';
import { TARGET_PID_HEX, TARGET_VID_HEX } from '../services/deviceCompatibility';
import { gm333ProtocolDriver, HardwareCommandResult } from '../services/hardwareCommunication';

interface RgbStudioModuleProps {
  activeProfile: MouseProfile;
  targetDevice: DetectedHardwareDevice | null;
  onSaveRgbToProfile: (rgb: RgbConfiguration) => void;
}

interface ColorPreset {
  name: string;
  hex: string;
  r: number;
  g: number;
  b: number;
}

const COLOR_PRESETS: ColorPreset[] = [
  { name: 'Ice Cyan', hex: '#38BDF8', r: 56, g: 189, b: 248 },
  { name: 'Tactical Amber', hex: '#F59E0B', r: 245, g: 158, b: 11 },
  { name: 'Emerald Matrix', hex: '#10B981', r: 16, g: 185, b: 129 },
  { name: 'Crimson Core', hex: '#EF4444', r: 239, g: 68, b: 68 },
  { name: 'Pure White', hex: '#F8FAFC', r: 248, g: 250, b: 252 },
  { name: 'Cobalt Pulse', hex: '#3B82F6', r: 59, g: 130, b: 246 },
  { name: 'Ultraviolet', hex: '#A855F7', r: 168, g: 85, b: 247 },
  { name: 'Solar Gold', hex: '#EAB308', r: 234, g: 179, b: 8 },
];

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).toUpperCase().padStart(2, '0'))
      .join('')
  );
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9A-Fa-f]{6}$/.test(cleaned)) return null;
  return {
    r: parseInt(cleaned.slice(0, 2), 16),
    g: parseInt(cleaned.slice(2, 4), 16),
    b: parseInt(cleaned.slice(4, 6), 16),
  };
}

function hslToRgbCss(h: number, s: number, l: number, alpha = 1): string {
  return `hsla(${Math.round(h) % 360}, ${s}%, ${l}%, ${alpha})`;
}

export const RgbStudioModule: React.FC<RgbStudioModuleProps> = ({
  activeProfile,
  targetDevice,
  onSaveRgbToProfile,
}) => {
  const [rgb, setRgb] = useState<RgbConfiguration>(activeProfile.rgb);
  const [hexInput, setHexInput] = useState<string>(activeProfile.rgb.hex);
  const [phase, setPhase] = useState<number>(0);
  const [lastResult, setLastResult] = useState<HardwareCommandResult | null>(null);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  // Sync when switching active profile
  useEffect(() => {
    setRgb(activeProfile.rgb);
    setHexInput(activeProfile.rgb.hex);
  }, [activeProfile.id]);

  // Animation loop for Breathing, Rainbow, and Wave software previews
  useEffect(() => {
    let rafId: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      // Speed scale 1..10
      const angularVelocity = 0.6 + rgb.speed * 0.45;
      setPhase((prev) => (prev + dt * angularVelocity) % 1000);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [rgb.speed]);

  const handleChannelChange = (channel: 'r' | 'g' | 'b', val: number) => {
    const clamped = Math.max(0, Math.min(255, Math.round(val)));
    const next = { ...rgb, [channel]: clamped };
    next.hex = rgbToHex(next.r, next.g, next.b);
    setRgb(next);
    setHexInput(next.hex);
  };

  const handleHexInputChange = (value: string) => {
    setHexInput(value);
    const parsed = hexToRgb(value);
    if (parsed) {
      const normalized = rgbToHex(parsed.r, parsed.g, parsed.b);
      setRgb((prev) => ({
        ...prev,
        ...parsed,
        hex: normalized,
      }));
    }
  };

  const handleSelectPreset = (preset: ColorPreset) => {
    setRgb((prev) => ({
      ...prev,
      hex: preset.hex,
      r: preset.r,
      g: preset.g,
      b: preset.b,
    }));
    setHexInput(preset.hex);
  };

  const handleModeChange = (mode: RgbEffectMode) => {
    setRgb((prev) => ({ ...prev, mode }));
  };

  const handleSaveToProfile = () => {
    onSaveRgbToProfile(rgb);
    const cmdResult = gm333ProtocolDriver.stageRgbPreviewOnly(rgb);
    setLastResult(cmdResult);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleResetDefault = () => {
    setRgb(DEFAULT_RGB_CONFIG);
    setHexInput(DEFAULT_RGB_CONFIG.hex);
  };

  // Compute live zone colors for Scroll Wheel (zone 0), Dorsal Logo (zone 1), and Underglow (zone 2)
  const computeZoneColor = (zoneOffset: number): { fill: string; glowAlpha: number } => {
    const baseBrightness = rgb.brightness / 100;
    if (baseBrightness <= 0.01) {
      return { fill: 'rgba(30, 41, 59, 0.35)', glowAlpha: 0 };
    }

    if (rgb.mode === 'static') {
      return {
        fill: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.max(0.2, baseBrightness)})`,
        glowAlpha: baseBrightness,
      };
    }

    if (rgb.mode === 'breathing') {
      const wave = (Math.sin(phase * 2.2) + 1) / 2; // 0..1
      const modulated = Math.max(0.08, wave * baseBrightness);
      return {
        fill: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${modulated})`,
        glowAlpha: modulated,
      };
    }

    if (rgb.mode === 'rainbow') {
      const hue = (phase * 75) % 360;
      return {
        fill: hslToRgbCss(hue, 90, 56, Math.max(0.2, baseBrightness)),
        glowAlpha: baseBrightness,
      };
    }

    // Wave mode: phase-shifted across zones
    const waveHue = (phase * 95 + zoneOffset * 65) % 360;
    return {
      fill: hslToRgbCss(waveHue, 92, 56, Math.max(0.2, baseBrightness)),
      glowAlpha: baseBrightness,
    };
  };

  const zoneWheel = computeZoneColor(0);
  const zoneLogo = computeZoneColor(1);
  const zoneRearLeft = computeZoneColor(2);
  const zoneRearRight = computeZoneColor(3);

  return (
    <div className="space-y-6">
      {/* Honest Hardware Distinction Notice */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-sky-600 dark:text-sky-400">
                <Eye className="w-3.5 h-3.5" />
                <span>Software Lighting Simulator (Preview Mode)</span>
              </span>
              <span aria-hidden="true" className="text-neutral-400">
                ·
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-600 dark:text-amber-400">
                <Lock className="w-3 h-3" />
                <span>
                  Hardware Register Write Locked (VID {TARGET_VID_HEX} / PID {TARGET_PID_HEX})
                </span>
              </span>
            </div>

            <h1 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">
              RGB Studio &amp; Multi-Zone Effect Simulator
            </h1>

            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 max-w-3xl">
              Preview Static, Breathing, Rainbow, and Wave effects in real time and save lighting
              parameters to your active local profile (
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                {activeProfile.name}
              </span>
              ). MOUSEFX does not claim or transmit unverified hardware LED commands to physical USB
              endpoints.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>

            <button
              type="button"
              onClick={handleSaveToProfile}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {savedNotice ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved to Profile</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Preview to Profile</span>
                </>
              )}
            </button>
          </div>
        </div>

        {lastResult && (
          <div className="mt-4 pt-4 border-t border-neutral-200 dark:border-[#232834] flex items-start gap-2.5 text-xs text-neutral-600 dark:text-neutral-300">
            <AlertCircle className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                {lastResult.title}:
              </span>{' '}
              {lastResult.message}
            </div>
          </div>
        )}
      </section>

      {/* Main Two-Column Workspace: Controls (7 cols) + Live GM333 Lighting Visualizer (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 7 Cols: Mode Selector, HEX Picker, RGB Sliders, Presets, Brightness & Speed */}
        <section className="lg:col-span-7 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 space-y-6">
          {/* Effect Mode Segmented Control */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                Lighting Effect Mode (Software Preview)
              </label>
              <span className="text-xs font-mono tabular-nums text-neutral-500">
                Active: {rgb.mode.toUpperCase()}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 bg-neutral-100 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834] rounded-lg">
              {(['static', 'breathing', 'rainbow', 'wave'] as RgbEffectMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleModeChange(mode)}
                  className={`py-2 px-3 text-xs font-semibold rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    rgb.mode === mode
                      ? 'bg-white dark:bg-[#1E2433] text-sky-600 dark:text-sky-400 shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  {mode} Preview
                </button>
              ))}
            </div>
          </div>

          {/* HEX Input & Native Color Picker + RGB Sliders */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-4 border-t border-neutral-200 dark:border-[#232834]">
            {/* HEX Colour Picker Column */}
            <div className="md:col-span-5 space-y-3">
              <label
                htmlFor="hex-color-input"
                className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200"
              >
                HEX Colour Picker
              </label>

              <div className="flex items-center gap-3">
                <label className="relative w-12 h-12 rounded-lg border border-neutral-300 dark:border-[#2E3545] overflow-hidden shrink-0 cursor-pointer">
                  <input
                    type="color"
                    aria-label="Choose colour swatch"
                    value={rgb.hex}
                    onChange={(e) => handleHexInputChange(e.target.value)}
                    className="sr-only"
                  />
                  <span
                    className="block w-full h-full"
                    style={{ backgroundColor: rgb.hex }}
                  />
                </label>

                <div className="flex-1">
                  <input
                    id="hex-color-input"
                    type="text"
                    value={hexInput}
                    maxLength={7}
                    onChange={(e) => handleHexInputChange(e.target.value)}
                    placeholder="#38BDF8"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums uppercase rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-300 dark:border-[#2A303F] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-sky-500"
                  />
                  <div className="mt-1 text-[11px] font-mono tabular-nums text-neutral-500">
                    RGB({rgb.r}, {rgb.g}, {rgb.b})
                  </div>
                </div>
              </div>
            </div>

            {/* RGB Channel Sliders Column */}
            <div className="md:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  RGB Channel Sliders (0–255)
                </span>
                <Palette className="w-3.5 h-3.5 text-neutral-400" />
              </div>

              {/* Red Channel */}
              <div className="flex items-center gap-3 text-xs">
                <span className="w-12 font-mono font-semibold text-rose-500">RED</span>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={rgb.r}
                  onChange={(e) => handleChannelChange('r', Number(e.target.value))}
                  aria-label="Red channel"
                  className="flex-1 accent-rose-500 cursor-pointer"
                />
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={rgb.r}
                  onChange={(e) => handleChannelChange('r', Number(e.target.value))}
                  aria-label="Red numeric value"
                  className="w-16 px-2 py-1 text-right font-mono tabular-nums rounded bg-neutral-50 dark:bg-[#10131A] border border-neutral-300 dark:border-[#2A303F] text-neutral-900 dark:text-neutral-100"
                />
              </div>

              {/* Green Channel */}
              <div className="flex items-center gap-3 text-xs">
                <span className="w-12 font-mono font-semibold text-emerald-500">GREEN</span>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={rgb.g}
                  onChange={(e) => handleChannelChange('g', Number(e.target.value))}
                  aria-label="Green channel"
                  className="flex-1 accent-emerald-500 cursor-pointer"
                />
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={rgb.g}
                  onChange={(e) => handleChannelChange('g', Number(e.target.value))}
                  aria-label="Green numeric value"
                  className="w-16 px-2 py-1 text-right font-mono tabular-nums rounded bg-neutral-50 dark:bg-[#10131A] border border-neutral-300 dark:border-[#2A303F] text-neutral-900 dark:text-neutral-100"
                />
              </div>

              {/* Blue Channel */}
              <div className="flex items-center gap-3 text-xs">
                <span className="w-12 font-mono font-semibold text-sky-500">BLUE</span>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={rgb.b}
                  onChange={(e) => handleChannelChange('b', Number(e.target.value))}
                  aria-label="Blue channel"
                  className="flex-1 accent-sky-500 cursor-pointer"
                />
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={rgb.b}
                  onChange={(e) => handleChannelChange('b', Number(e.target.value))}
                  aria-label="Blue numeric value"
                  className="w-16 px-2 py-1 text-right font-mono tabular-nums rounded bg-neutral-50 dark:bg-[#10131A] border border-neutral-300 dark:border-[#2A303F] text-neutral-900 dark:text-neutral-100"
                />
              </div>
            </div>
          </div>

          {/* Colour Presets */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834]">
            <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-2.5">
              Curated Colour Presets
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {COLOR_PRESETS.map((preset) => {
                const isSelected = rgb.hex.toUpperCase() === preset.hex.toUpperCase();
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-sky-500 bg-sky-500/10 text-neutral-900 dark:text-neutral-100 font-semibold'
                        : 'border-neutral-200 dark:border-[#232834] bg-neutral-50 dark:bg-[#10131A] text-neutral-700 dark:text-neutral-300 hover:border-neutral-400'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/20"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span className="truncate">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Brightness and Speed Controls */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834] grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label
                  htmlFor="rgb-brightness-slider"
                  className="font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5"
                >
                  <Sliders className="w-3.5 h-3.5 text-sky-500" />
                  <span>Preview Brightness</span>
                </label>
                <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                  {rgb.brightness}%
                </span>
              </div>
              <input
                id="rgb-brightness-slider"
                type="range"
                min={0}
                max={100}
                value={rgb.brightness}
                onChange={(e) =>
                  setRgb((prev) => ({ ...prev, brightness: Number(e.target.value) }))
                }
                className="w-full accent-sky-500 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-neutral-400 mt-1">
                <span>0% (LED Off)</span>
                <span>50%</span>
                <span>100% (Max)</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label
                  htmlFor="rgb-speed-slider"
                  className="font-semibold text-neutral-800 dark:text-neutral-200"
                >
                  Effect Cycle Speed
                </label>
                <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                  Level {rgb.speed} / 10
                </span>
              </div>
              <input
                id="rgb-speed-slider"
                type="range"
                min={1}
                max={10}
                value={rgb.speed}
                disabled={rgb.mode === 'static'}
                onChange={(e) =>
                  setRgb((prev) => ({ ...prev, speed: Number(e.target.value) }))
                }
                className="w-full accent-sky-500 cursor-pointer disabled:opacity-40"
              />
              <div className="flex justify-between text-[11px] font-mono text-neutral-400 mt-1">
                <span>1 (Slow)</span>
                <span>{rgb.mode === 'static' ? 'N/A in Static' : '5 (Balanced)'}</span>
                <span>10 (Fast)</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right 5 Cols: Live Multi-Zone Chassis Preview */}
        <section className="lg:col-span-5 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-[#232834]">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  GM333 Multi-Zone Software Visualizer
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Simulated Scroll Wheel, Dorsal Emblem &amp; Perimeter Light Strip
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-sky-600 dark:text-sky-400 font-semibold">
                SIMULATION
              </span>
            </div>

            {/* Chassis Lighting Canvas Stage */}
            <div className="my-5 rounded-xl bg-[#0B0D13] border border-[#1E2330] p-6 flex flex-col items-center justify-center relative overflow-hidden">
              <div className="w-56 h-72 flex items-center justify-center">
                <svg
                  viewBox="0 0 240 320"
                  className="w-full h-full"
                  aria-label="ANT Esports GM333 RGB Lighting Simulation"
                >
                  {/* Perimeter Underglow Left & Right Arcs */}
                  <path
                    d="M46,130 C38,215 62,292 120,295"
                    fill="none"
                    stroke={zoneRearLeft.fill}
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M194,130 C202,215 178,292 120,295"
                    fill="none"
                    stroke={zoneRearRight.fill}
                    strokeWidth="6"
                    strokeLinecap="round"
                  />

                  {/* Main Matte Graphite Chassis Body */}
                  <path
                    d="M62,40 C62,18 178,18 178,40 L188,145 C194,225 170,288 120,288 C70,288 46,225 52,145 Z"
                    fill="#151922"
                    stroke="#2B3244"
                    strokeWidth="2.5"
                  />

                  {/* Left & Right Button Seam Lines */}
                  <path
                    d="M62,125 L178,125 M120,22 L120,125"
                    stroke="#252B3B"
                    strokeWidth="2"
                  />

                  {/* Illuminated Scroll Wheel Zone */}
                  <rect
                    x="108"
                    y="45"
                    width="24"
                    height="52"
                    rx="11"
                    fill="#10131A"
                    stroke={zoneWheel.fill}
                    strokeWidth="3.5"
                  />

                  {/* DPI Button */}
                  <rect
                    x="112"
                    y="104"
                    width="16"
                    height="16"
                    rx="4"
                    fill="#1E2433"
                    stroke="#334155"
                    strokeWidth="1.5"
                  />

                  {/* Illuminated Dorsal Logo Emblem Zone */}
                  <circle
                    cx="120"
                    cy="212"
                    r="26"
                    fill="none"
                    stroke={zoneLogo.fill}
                    strokeWidth="3.5"
                  />
                  <path
                    d="M108,218 L120,196 L132,218 L125,218 L120,208 L115,218 Z"
                    fill={zoneLogo.fill}
                  />

                  {/* Rear Underglow Accent Diffuser Slots */}
                  <rect
                    x="76"
                    y="274"
                    width="24"
                    height="5"
                    rx="2.5"
                    fill={zoneRearLeft.fill}
                  />
                  <rect
                    x="110"
                    y="278"
                    width="20"
                    height="5"
                    rx="2.5"
                    fill={zoneLogo.fill}
                  />
                  <rect
                    x="140"
                    y="274"
                    width="24"
                    height="5"
                    rx="2.5"
                    fill={zoneRearRight.fill}
                  />
                </svg>
              </div>

              <div className="w-full pt-3 border-t border-neutral-800/80 flex items-center justify-between text-[11px] font-mono tabular-nums text-neutral-400">
                <span>MODE: {rgb.mode.toUpperCase()}</span>
                <span>HEX: {rgb.hex}</span>
                <span>LUM: {rgb.brightness}%</span>
              </div>
            </div>
          </div>

          {/* Explicit Hardware Distinction Footer */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834] space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">
                Target Hardware Status
              </span>
              <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                {targetDevice
                  ? `GM333 Connected (${targetDevice.vidHex}:${targetDevice.pidHex})`
                  : `VID ${TARGET_VID_HEX}:${TARGET_PID_HEX} Not Connected`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">
                Hardware Command Transmission
              </span>
              <span className="font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                Disabled (Preview Only)
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
