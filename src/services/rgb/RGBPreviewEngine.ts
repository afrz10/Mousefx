import type { RgbConfiguration } from '../../types/mousefx';
import { clampRange, hslaString, rgbToHsl } from '../../utils/color';

export interface RgbZoneFrame {
  wheel: string;
  logo: string;
  leftArc: string;
  rightArc: string;
  rearDiffuser: string;
  glowStrength: number;
}

/**
 * Pure lighting frame computation engine for Visual Preview Mode.
 * Supports: static, breathing, rainbow, wave, reverse, breeze.
 */
export function computeRgbFrame(
  config: RgbConfiguration,
  phase: number,
  reducedMotion = false
): RgbZoneFrame {
  const brightness = clampRange(config.brightness / 100, 0, 1);
  const intensity = clampRange(config.intensity / 100, 0, 1);
  const effAlpha = brightness * (0.25 + 0.75 * intensity);

  if (brightness <= 0.01) {
    const off = 'rgba(39, 43, 54, 0.45)';
    return {
      wheel: off,
      logo: off,
      leftArc: off,
      rightArc: off,
      rearDiffuser: off,
      glowStrength: 0,
    };
  }

  const staticColor = `rgba(${config.r}, ${config.g}, ${config.b}, ${clampRange(effAlpha, 0.15, 1).toFixed(3)})`;
  if (config.mode === 'static' || reducedMotion) {
    return {
      wheel: staticColor,
      logo: staticColor,
      leftArc: staticColor,
      rightArc: staticColor,
      rearDiffuser: staticColor,
      glowStrength: effAlpha,
    };
  }

  const dirSign = config.direction === 'reverse' ? -1 : 1;
  const hsl = rgbToHsl(config.r, config.g, config.b);

  if (config.mode === 'breathing') {
    const pulse = (Math.sin(phase * 2.0 * dirSign) + 1) / 2;
    const minFloor = 0.08;
    const alpha = minFloor + (effAlpha - minFloor) * pulse;
    const col = `rgba(${config.r}, ${config.g}, ${config.b}, ${clampRange(alpha, 0.06, 1).toFixed(3)})`;
    return {
      wheel: col,
      logo: col,
      leftArc: col,
      rightArc: col,
      rearDiffuser: col,
      glowStrength: alpha,
    };
  }

  if (config.mode === 'rainbow') {
    const baseHue = phase * 65 * dirSign;
    const sat = 65 + 30 * intensity;
    const col = hslaString(baseHue, sat, 56, effAlpha);
    return {
      wheel: col,
      logo: col,
      leftArc: col,
      rightArc: col,
      rearDiffuser: col,
      glowStrength: effAlpha,
    };
  }

  if (config.mode === 'wave') {
    const sat = 70 + 25 * intensity;
    const zoneColor = (offset: number) =>
      hslaString(phase * 85 * dirSign + offset * 52, sat, 56, effAlpha);
    return {
      wheel: zoneColor(0),
      leftArc: zoneColor(1),
      logo: zoneColor(2),
      rightArc: zoneColor(1.4),
      rearDiffuser: zoneColor(3),
      glowStrength: effAlpha,
    };
  }

  if (config.mode === 'reverse') {
    // Dedicated reverse travelling sweep using user's hue + complementary contrast
    const sweepSign = -dirSign;
    const zoneAlpha = (offset: number) => {
      const wave = (Math.sin(phase * 2.6 * sweepSign + offset * 1.15) + 1) / 2;
      return clampRange(0.14 + effAlpha * 0.86 * wave, 0.1, 1);
    };
    const zoneHue = (offset: number) => hsl.h + offset * 28 * intensity;
    return {
      wheel: hslaString(zoneHue(0), Math.max(hsl.s, 55), clampRange(hsl.l, 45, 68), zoneAlpha(3)),
      leftArc: hslaString(zoneHue(1), Math.max(hsl.s, 55), clampRange(hsl.l, 45, 68), zoneAlpha(2)),
      rightArc: hslaString(zoneHue(1), Math.max(hsl.s, 55), clampRange(hsl.l, 45, 68), zoneAlpha(2)),
      logo: hslaString(zoneHue(2), Math.max(hsl.s, 55), clampRange(hsl.l, 45, 68), zoneAlpha(1)),
      rearDiffuser: hslaString(zoneHue(3), Math.max(hsl.s, 55), clampRange(hsl.l, 45, 68), zoneAlpha(0)),
      glowStrength: effAlpha * 0.85,
    };
  }

  // Breeze mode: gentle, slow phase-shifted luminance drift around chosen colour
  const breezeZone = (offset: number) => {
    const gentle = (Math.sin(phase * 1.15 * dirSign + offset * 0.9) + 1) / 2;
    const shiftHue = hsl.h + Math.sin(phase * 0.55 + offset * 0.6) * (24 * intensity);
    const alpha = clampRange(0.22 + (effAlpha - 0.22) * (0.35 + 0.65 * gentle), 0.12, 1);
    return hslaString(shiftHue, Math.max(hsl.s, 45), clampRange(hsl.l, 48, 72), alpha);
  };

  return {
    wheel: breezeZone(0),
    logo: breezeZone(1.2),
    leftArc: breezeZone(0.7),
    rightArc: breezeZone(1.6),
    rearDiffuser: breezeZone(2.3),
    glowStrength: effAlpha * 0.7,
  };
}
