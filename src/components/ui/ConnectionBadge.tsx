import React from 'react';
import type { DeviceConnectionState } from '../../types/mousefx';

interface ConnectionBadgeProps {
  state: DeviceConnectionState;
  compact?: boolean;
}

const BADGE_MAP: Record<
  DeviceConnectionState,
  { label: string; dotColor: string; bg: string; text: string; border: string }
> = {
  connected: {
    label: 'Connected',
    dotColor: '#22c55e',
    bg: 'rgba(34, 197, 94, 0.1)',
    text: '#86efac',
    border: 'rgba(34, 197, 94, 0.25)',
  },
  disconnected: {
    label: 'Disconnected',
    dotColor: '#71717a',
    bg: 'rgba(113, 113, 122, 0.12)',
    text: '#a1a1aa',
    border: 'rgba(255, 255, 255, 0.08)',
  },
  unsupported: {
    label: 'Unsupported device',
    dotColor: '#eab308',
    bg: 'rgba(234, 179, 8, 0.1)',
    text: '#fde047',
    border: 'rgba(234, 179, 8, 0.24)',
  },
  unavailable: {
    label: 'Device unavailable',
    dotColor: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.12)',
    text: '#fcd34d',
    border: 'rgba(245, 158, 11, 0.26)',
  },
  communication_error: {
    label: 'Communication error',
    dotColor: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.1)',
    text: '#fca5a5',
    border: 'rgba(239, 68, 68, 0.26)',
  },
};

export const ConnectionBadge: React.FC<ConnectionBadgeProps> = ({ state, compact = false }) => {
  const cfg = BADGE_MAP[state];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[11.5px]'
      }`}
      style={{
        background: cfg.bg,
        color: cfg.text,
        border: `1px solid ${cfg.border}`,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ background: cfg.dotColor }}
      />
      <span>{cfg.label}</span>
    </span>
  );
};
