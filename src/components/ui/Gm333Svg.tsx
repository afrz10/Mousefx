import React from 'react';
import type { RgbZoneFrame } from '../../services/rgb/RGBPreviewEngine';

export type Gm333ButtonKey =
  | 'left'
  | 'right'
  | 'middle'
  | 'fire'
  | 'side_forward'
  | 'side_back'
  | 'dpi_cycle'
  | 'rgb_cycle';

interface Gm333SvgProps {
  mode: 'rgb' | 'buttons' | 'click-lab';
  rgbFrame?: RgbZoneFrame;
  selectedButtonKey?: Gm333ButtonKey | null;
  onSelectButton?: (key: Gm333ButtonKey) => void;
  activeSwitches?: Record<number, boolean>;
  activeScrollDir?: 'up' | 'down' | null;
  className?: string;
}

/**
 * Clean, technical top-down schematic of the right-handed ergonomic ANT Esports GM333
 * (thumb wing rest, ring-finger rest, dedicated fire key, dual side buttons, DPI & RGB keys).
 * Zero fake 3D renders or gaudy neon glow.
 */
export const Gm333Svg: React.FC<Gm333SvgProps> = ({
  mode,
  rgbFrame,
  selectedButtonKey,
  onSelectButton,
  activeSwitches = {},
  activeScrollDir = null,
  className = 'w-full h-full',
}) => {
  const interactive = mode === 'buttons' && Boolean(onSelectButton);

  const btnFill = (key: Gm333ButtonKey, switchCode?: number) => {
    if (mode === 'click-lab' && switchCode !== undefined && activeSwitches[switchCode]) {
      return 'var(--accent)';
    }
    if (mode === 'buttons' && selectedButtonKey === key) {
      return 'var(--accent-soft)';
    }
    return '#181b23';
  };

  const btnStroke = (key: Gm333ButtonKey, switchCode?: number) => {
    if (mode === 'click-lab' && switchCode !== undefined && activeSwitches[switchCode]) {
      return '#f4f4f5';
    }
    if (mode === 'buttons' && selectedButtonKey === key) {
      return 'var(--accent)';
    }
    return '#2e3342';
  };

  const bindProps = (key: Gm333ButtonKey, label: string) =>
    interactive
      ? {
          role: 'button' as const,
          tabIndex: 0,
          'aria-label': `Select ${label}`,
          style: { cursor: 'pointer', outline: 'none' },
          onClick: () => onSelectButton?.(key),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectButton?.(key);
            }
          },
        }
      : {};

  const wheelStroke =
    mode === 'rgb'
      ? rgbFrame?.wheel || 'var(--accent)'
      : mode === 'click-lab' && (activeSwitches[1] || activeScrollDir)
      ? 'var(--accent)'
      : btnStroke('middle', 1);

  const logoColor =
    mode === 'rgb' ? rgbFrame?.logo || 'var(--accent)' : '#343949';
  const leftArcColor =
    mode === 'rgb' ? rgbFrame?.leftArc || 'var(--accent)' : 'transparent';
  const rightArcColor =
    mode === 'rgb' ? rgbFrame?.rightArc || 'var(--accent)' : 'transparent';
  const rearColor =
    mode === 'rgb' ? rgbFrame?.rearDiffuser || 'var(--accent)' : '#252936';

  return (
    <svg
      viewBox="0 0 280 360"
      className={className}
      aria-label="ANT Esports GM333 schematic"
    >
      {mode === 'rgb' && (
        <defs>
          <filter id="mfx-led-soft" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      )}
      {/* Cable stem */}
      <path
        d="M138,14 L138,34"
        stroke="#2a2e3b"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <rect x="130" y="29" width="16" height="10" rx="3" fill="#1d2029" stroke="#303545" strokeWidth="1.2" />

      {/* Subtle RGB perimeter light strips (visible in RGB mode) */}
      {mode === 'rgb' && (
        <g filter="url(#mfx-led-soft)">
          <path
            d="M52,188 C45,252 68,314 138,322"
            fill="none"
            stroke={leftArcColor}
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.95"
          />
          <path
            d="M222,182 C230,248 206,314 138,322"
            fill="none"
            stroke={rightArcColor}
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.95"
          />
        </g>
      )}

      {/* Outer ergonomic right-handed silhouette (thumb wing + ring flare) */}
      <path
        d="M78,44 C82,28 194,28 198,44 L214,122 C226,144 234,174 226,214 C216,274 188,316 138,318 C88,316 60,276 54,232 C42,226 32,208 38,176 C44,142 56,120 66,94 Z"
        fill="#13161d"
        stroke="#2e3342"
        strokeWidth="2"
      />

      {/* Thumb rest contour line */}
      <path
        d="M66,102 C60,152 54,198 66,246"
        fill="none"
        stroke="#232734"
        strokeWidth="1.5"
      />
      {/* Ring-finger rest contour line */}
      <path
        d="M206,102 C216,146 218,194 206,242"
        fill="none"
        stroke="#232734"
        strokeWidth="1.5"
      />

      {/* Button 1: Left Click */}
      <g {...bindProps('left', 'Button 1 Left Click')}>
        <path
          d="M79,48 C82,36 121,34 134,35 L134,132 L68,128 C70,98 73,70 79,48 Z"
          fill={btnFill('left', 0)}
          stroke={btnStroke('left', 0)}
          strokeWidth="1.6"
        />
        <text
          x="102"
          y="88"
          textAnchor="middle"
          fill={mode === 'click-lab' && activeSwitches[0] ? '#ffffff' : '#9ca3af'}
          fontSize="10"
          fontWeight="600"
          fontFamily="var(--font-mono)"
          pointerEvents="none"
        >
          {mode === 'buttons' ? '1' : 'LMB'}
        </text>
      </g>

      {/* Button 4: Dedicated Rapid Fire Key beside Left Click */}
      <g {...bindProps('fire', 'Button 4 Rapid Fire Key')}>
        <rect
          x="61"
          y="56"
          width="13"
          height="36"
          rx="4"
          fill={btnFill('fire')}
          stroke={btnStroke('fire')}
          strokeWidth="1.5"
        />
        {mode === 'buttons' && (
          <text
            x="48"
            y="78"
            textAnchor="end"
            fill={selectedButtonKey === 'fire' ? 'var(--accent-text)' : '#71717a'}
            fontSize="10"
            fontFamily="var(--font-mono)"
            fontWeight="600"
          >
            4
          </text>
        )}
      </g>

      {/* Button 2: Right Click */}
      <g {...bindProps('right', 'Button 2 Right Click')}>
        <path
          d="M197,48 C194,36 155,34 142,35 L142,132 L208,128 C206,98 203,70 197,48 Z"
          fill={btnFill('right', 2)}
          stroke={btnStroke('right', 2)}
          strokeWidth="1.6"
        />
        <text
          x="174"
          y="88"
          textAnchor="middle"
          fill={mode === 'click-lab' && activeSwitches[2] ? '#ffffff' : '#9ca3af'}
          fontSize="10"
          fontWeight="600"
          fontFamily="var(--font-mono)"
          pointerEvents="none"
        >
          {mode === 'buttons' ? '2' : 'RMB'}
        </text>
      </g>

      {/* Button 3: Middle Scroll Wheel */}
      <g {...bindProps('middle', 'Button 3 Scroll Wheel')}>
        <rect
          x="126"
          y="52"
          width="24"
          height="50"
          rx="11"
          fill={
            mode === 'click-lab' && (activeSwitches[1] || activeScrollDir)
              ? 'var(--accent)'
              : '#101218'
          }
          stroke={wheelStroke}
          strokeWidth={mode === 'rgb' ? '3' : '2'}
        />
        {/* Wheel grip notches */}
        <line x1="132" y1="68" x2="144" y2="68" stroke="#3f4558" strokeWidth="1.5" strokeLinecap="round" pointerEvents="none" />
        <line x1="132" y1="77" x2="144" y2="77" stroke="#3f4558" strokeWidth="1.5" strokeLinecap="round" pointerEvents="none" />
        <line x1="132" y1="86" x2="144" y2="86" stroke="#3f4558" strokeWidth="1.5" strokeLinecap="round" pointerEvents="none" />
      </g>

      {/* Button 7: Top DPI Switch */}
      <g {...bindProps('dpi_cycle', 'Button 7 DPI Switch')}>
        <rect
          x="129"
          y="114"
          width="18"
          height="22"
          rx="4"
          fill={btnFill('dpi_cycle')}
          stroke={btnStroke('dpi_cycle')}
          strokeWidth="1.5"
        />
        <text
          x="138"
          y="128"
          textAnchor="middle"
          fill="#a1a1aa"
          fontSize="7.5"
          fontWeight="600"
          fontFamily="var(--font-mono)"
          pointerEvents="none"
        >
          {mode === 'buttons' ? '7' : 'DPI'}
        </text>
      </g>

      {/* Button 8: Top RGB Mode Switch */}
      <g {...bindProps('rgb_cycle', 'Button 8 RGB Switch')}>
        <rect
          x="129"
          y="144"
          width="18"
          height="20"
          rx="4"
          fill={btnFill('rgb_cycle')}
          stroke={btnStroke('rgb_cycle')}
          strokeWidth="1.5"
        />
        <text
          x="138"
          y="157"
          textAnchor="middle"
          fill="#a1a1aa"
          fontSize="7.5"
          fontWeight="600"
          fontFamily="var(--font-mono)"
          pointerEvents="none"
        >
          {mode === 'buttons' ? '8' : 'LED'}
        </text>
      </g>

      {/* Button 5: Side Forward (X2) */}
      <g {...bindProps('side_forward', 'Button 5 Side Forward')}>
        <rect
          x="45"
          y="138"
          width="13"
          height="36"
          rx="4.5"
          fill={btnFill('side_forward', 4)}
          stroke={btnStroke('side_forward', 4)}
          strokeWidth="1.5"
        />
        <text
          x="35"
          y="160"
          textAnchor="end"
          fill={
            (mode === 'click-lab' && activeSwitches[4]) ||
            (mode === 'buttons' && selectedButtonKey === 'side_forward')
              ? 'var(--accent-text)'
              : '#71717a'
          }
          fontSize="9.5"
          fontWeight="600"
          fontFamily="var(--font-mono)"
          pointerEvents="none"
        >
          {mode === 'buttons' ? '5' : 'X2'}
        </text>
      </g>

      {/* Button 6: Side Backward (X1) */}
      <g {...bindProps('side_back', 'Button 6 Side Backward')}>
        <rect
          x="45"
          y="182"
          width="13"
          height="36"
          rx="4.5"
          fill={btnFill('side_back', 3)}
          stroke={btnStroke('side_back', 3)}
          strokeWidth="1.5"
        />
        <text
          x="35"
          y="204"
          textAnchor="end"
          fill={
            (mode === 'click-lab' && activeSwitches[3]) ||
            (mode === 'buttons' && selectedButtonKey === 'side_back')
              ? 'var(--accent-text)'
              : '#71717a'
          }
          fontSize="9.5"
          fontWeight="600"
          fontFamily="var(--font-mono)"
          pointerEvents="none"
        >
          {mode === 'buttons' ? '6' : 'X1'}
        </text>
      </g>

      {/* Dorsal chevron emblem zone */}
      <g filter={mode === 'rgb' ? 'url(#mfx-led-soft)' : undefined}>
        <circle
          cx="138"
          cy="242"
          r="26"
          fill="none"
          stroke={logoColor}
          strokeWidth={mode === 'rgb' ? '2.8' : '1.6'}
        />
        <path
          d="M124,249 L138,233 L152,249"
          fill="none"
          stroke={logoColor}
          strokeWidth={mode === 'rgb' ? '3.5' : '2.2'}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Rear diffuser segments */}
      <g filter={mode === 'rgb' ? 'url(#mfx-led-soft)' : undefined}>
        <rect x="92" y="302" width="26" height="4.5" rx="2.2" fill={rearColor} />
        <rect x="125" y="306" width="26" height="4.5" rx="2.2" fill={mode === 'rgb' ? logoColor : rearColor} />
        <rect x="158" y="302" width="26" height="4.5" rx="2.2" fill={rearColor} />
      </g>

      {/* Button callout badge for middle wheel when in buttons mode */}
      {mode === 'buttons' && (
        <text
          x="138"
          y="44"
          textAnchor="middle"
          fill={selectedButtonKey === 'middle' ? 'var(--accent-text)' : '#71717a'}
          fontSize="9.5"
          fontWeight="600"
          fontFamily="var(--font-mono)"
          pointerEvents="none"
        >
          3
        </text>
      )}
    </svg>
  );
};
