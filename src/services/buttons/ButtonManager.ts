import type {
  ButtonActionType,
  ButtonMapping,
  ButtonProfilePreset,
} from '../../types/mousefx';

export const BUTTON_ACTION_OPTIONS: Array<{ type: ButtonActionType; label: string }> = [
  { type: 'default', label: 'Default Action' },
  { type: 'left_click', label: 'Left Click' },
  { type: 'right_click', label: 'Right Click' },
  { type: 'middle_click', label: 'Middle Click' },
  { type: 'forward', label: 'Forward' },
  { type: 'backward', label: 'Backward' },
  { type: 'shortcut', label: 'Keyboard Shortcut' },
  { type: 'multimedia', label: 'Multimedia Action' },
  { type: 'disabled', label: 'Disabled' },
];

export const MULTIMEDIA_ACTIONS: string[] = [
  'Play / Pause',
  'Next Track',
  'Previous Track',
  'Volume Up',
  'Volume Down',
  'Mute Audio',
  'Stop Playback',
];

export const SHORTCUT_PRESETS: string[] = [
  'Ctrl+C',
  'Ctrl+V',
  'Ctrl+Z',
  'Ctrl+Shift+T',
  'Alt+Tab',
  'Win+D',
  'F5',
  'Escape',
];

/**
 * Published 8-button physical layout for ANT Esports GM333.
 * Note: Exact onboard HID button IDs remain pending physical verification.
 */
export const DEFAULT_BUTTON_MAPPINGS: ButtonMapping[] = [
  {
    buttonIndex: 1,
    keyId: 'left',
    physicalLabel: 'Button 1 — Left Click',
    defaultActionLabel: 'Left Click',
    actionType: 'left_click',
    assignedAction: 'Left Click',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 2,
    keyId: 'right',
    physicalLabel: 'Button 2 — Right Click',
    defaultActionLabel: 'Right Click',
    actionType: 'right_click',
    assignedAction: 'Right Click',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 3,
    keyId: 'middle',
    physicalLabel: 'Button 3 — Middle / Wheel Click',
    defaultActionLabel: 'Middle Click',
    actionType: 'middle_click',
    assignedAction: 'Middle Click',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 4,
    keyId: 'fire',
    physicalLabel: 'Button 4 — Rapid Fire Key',
    defaultActionLabel: 'Fire Key (Triple Click)',
    actionType: 'default',
    assignedAction: 'Default (Fire Key)',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 5,
    keyId: 'side_forward',
    physicalLabel: 'Button 5 — Side Forward (X2)',
    defaultActionLabel: 'Forward',
    actionType: 'forward',
    assignedAction: 'Forward',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 6,
    keyId: 'side_back',
    physicalLabel: 'Button 6 — Side Backward (X1)',
    defaultActionLabel: 'Backward',
    actionType: 'backward',
    assignedAction: 'Backward',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 7,
    keyId: 'dpi_cycle',
    physicalLabel: 'Button 7 — Top DPI Switch',
    defaultActionLabel: 'DPI Loop',
    actionType: 'default',
    assignedAction: 'Default (DPI Loop)',
    isHardwareWriteSupported: false,
  },
  {
    buttonIndex: 8,
    keyId: 'rgb_cycle',
    physicalLabel: 'Button 8 — Top RGB Mode Switch',
    defaultActionLabel: 'RGB Mode Cycle',
    actionType: 'default',
    assignedAction: 'Default (RGB Mode Cycle)',
    isHardwareWriteSupported: false,
  },
];

export const INITIAL_BUTTON_PRESETS: ButtonProfilePreset[] = [
  {
    id: 'btn-preset-default',
    name: 'GM333 Factory Blueprint',
    description: 'Standard 8-button published layout.',
    mappings: cloneMappings(DEFAULT_BUTTON_MAPPINGS),
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'btn-preset-productivity',
    name: 'Desktop Productivity',
    description: 'Maps Fire key to Copy and top RGB button to Play / Pause.',
    mappings: DEFAULT_BUTTON_MAPPINGS.map((m) => {
      if (m.keyId === 'fire') {
        return {
          ...m,
          actionType: 'shortcut',
          customValue: 'Ctrl+C',
          assignedAction: 'Shortcut: Ctrl+C',
        };
      }
      if (m.keyId === 'rgb_cycle') {
        return {
          ...m,
          actionType: 'multimedia',
          customValue: 'Play / Pause',
          assignedAction: 'Media: Play / Pause',
        };
      }
      return { ...m };
    }),
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

export function cloneMappings(mappings: ButtonMapping[]): ButtonMapping[] {
  return mappings.map((m) => ({ ...m }));
}

export function formatAssignedAction(
  mapping: Pick<ButtonMapping, 'actionType' | 'defaultActionLabel' | 'customValue'>
): string {
  switch (mapping.actionType) {
    case 'default':
      return `Default (${mapping.defaultActionLabel})`;
    case 'left_click':
      return 'Left Click';
    case 'right_click':
      return 'Right Click';
    case 'middle_click':
      return 'Middle Click';
    case 'forward':
      return 'Forward';
    case 'backward':
      return 'Backward';
    case 'shortcut':
      return `Shortcut: ${mapping.customValue?.trim() || 'Ctrl+C'}`;
    case 'multimedia':
      return `Media: ${mapping.customValue?.trim() || 'Play / Pause'}`;
    case 'disabled':
      return 'Disabled';
    default:
      return mapping.defaultActionLabel;
  }
}

/**
 * Safety guard: prevents leaving the mouse with zero Left Click buttons.
 */
export function canUpdateButtonMapping(
  current: ButtonMapping[],
  targetIndex: number,
  nextType: ButtonActionType
): { allowed: boolean; reason?: string } {
  const simulated = current.map((m) =>
    m.buttonIndex === targetIndex ? { ...m, actionType: nextType } : m
  );
  const leftClickCount = simulated.filter((m) => m.actionType === 'left_click').length;
  if (leftClickCount < 1) {
    return {
      allowed: false,
      reason: 'Safety guard: at least one physical button must remain assigned to Left Click.',
    };
  }
  return { allowed: true };
}
