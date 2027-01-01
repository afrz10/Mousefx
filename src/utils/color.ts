export interface RgbTriplet {
  r: number;
  g: number;
  b: number;
}

export function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function clampRange(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((n) => n.toString(16).toUpperCase().padStart(2, '0'))
      .join('')
  );
}

export function hexToRgb(hex: string): RgbTriplet | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9A-Fa-f]{6}$/.test(cleaned)) return null;
  return {
    r: parseInt(cleaned.slice(0, 2), 16),
    g: parseInt(cleaned.slice(2, 4), 16),
    b: parseInt(cleaned.slice(4, 6), 16),
  };
}

export function normalizeHex(hex: string, fallback = '#3B82F6'): string {
  const parsed = hexToRgb(hex);
  return parsed ? rgbToHex(parsed.r, parsed.g, parsed.b) : fallback;
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s: s * 100, l: l * 100 };
}

export function hslaString(h: number, s: number, l: number, alpha = 1): string {
  const wrappedHue = ((h % 360) + 360) % 360;
  return `hsla(${wrappedHue.toFixed(1)}, ${clampRange(s, 0, 100).toFixed(1)}%, ${clampRange(l, 0, 100).toFixed(1)}%, ${clampRange(alpha, 0, 1).toFixed(3)})`;
}
