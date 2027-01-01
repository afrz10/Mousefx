import React, { useEffect, useState } from 'react';
import {
  Info,
  Lock,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
} from 'lucide-react';
import type {
  AppEventLevel,
  ButtonActionType,
  ButtonMapping,
  ButtonProfilePreset,
  MouseProfile,
} from '../types/mousefx';
import {
  BUTTON_ACTION_OPTIONS,
  canUpdateButtonMapping,
  cloneMappings,
  DEFAULT_BUTTON_MAPPINGS,
  formatAssignedAction,
  MULTIMEDIA_ACTIONS,
  SHORTCUT_PRESETS,
} from '../services/buttons/ButtonManager';
import { Gm333Svg, type Gm333ButtonKey } from '../components/ui/Gm333Svg';

interface ButtonStudioPageProps {
  activeProfile: MouseProfile;
  buttonPresets: ButtonProfilePreset[];
  onSaveButtonsToProfile: (mappings: ButtonMapping[]) => Promise<void>;
  onUpdateButtonPresets: (presets: ButtonProfilePreset[]) => Promise<void>;
  onToast: (level: AppEventLevel, title: string, description?: string) => void;
}

export const ButtonStudioPage: React.FC<ButtonStudioPageProps> = ({
  activeProfile,
  buttonPresets,
  onSaveButtonsToProfile,
  onUpdateButtonPresets,
  onToast,
}) => {
  const [mappings, setMappings] = useState<ButtonMapping[]>(() =>
    cloneMappings(activeProfile.buttonMappings)
  );
  const [selectedKey, setSelectedKey] = useState<Gm333ButtonKey>('left');
  const [newPresetName, setNewPresetName] = useState('');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setMappings(cloneMappings(activeProfile.buttonMappings));
    setDirty(false);
  }, [activeProfile.id]);

  const selectedButton =
    mappings.find((m) => m.keyId === selectedKey) || mappings[0];

  const handleActionTypeChange = (buttonIndex: number, nextType: ButtonActionType) => {
    const check = canUpdateButtonMapping(mappings, buttonIndex, nextType);
    if (!check.allowed) {
      onToast('warning', 'Action Blocked', check.reason);
      return;
    }

    setMappings((prev) =>
      prev.map((m) => {
        if (m.buttonIndex !== buttonIndex) return m;
        const customValue =
          nextType === 'shortcut'
            ? m.customValue || SHORTCUT_PRESETS[0]
            : nextType === 'multimedia'
            ? m.customValue || MULTIMEDIA_ACTIONS[0]
            : undefined;
        return {
          ...m,
          actionType: nextType,
          customValue,
          assignedAction: formatAssignedAction({
            actionType: nextType,
            defaultActionLabel: m.defaultActionLabel,
            customValue,
          }),
        };
      })
    );
    setDirty(true);
  };

  const handleCustomValueChange = (buttonIndex: number, val: string) => {
    setMappings((prev) =>
      prev.map((m) => {
        if (m.buttonIndex !== buttonIndex) return m;
        return {
          ...m,
          customValue: val,
          assignedAction: formatAssignedAction({
            actionType: m.actionType,
            defaultActionLabel: m.defaultActionLabel,
            customValue: val,
          }),
        };
      })
    );
    setDirty(true);
  };

  const handleRestoreDefaults = () => {
    setMappings(cloneMappings(DEFAULT_BUTTON_MAPPINGS));
    setDirty(true);
    onToast('info', 'Defaults Restored', 'Review and click Save Configuration to store in your active profile.');
  };

  const handleSave = async () => {
    await onSaveButtonsToProfile(mappings);
    setDirty(false);
    onToast(
      'info',
      'Button Blueprint Saved Locally',
      'Saved to active profile. Onboard GM333 button remapping is not verified yet, so no hardware writes were sent.'
    );
  };

  const handleSaveButtonPreset = async () => {
    const name = newPresetName.trim();
    if (!name) {
      onToast('warning', 'Enter a Preset Name', 'Provide a name before saving a button profile.');
      return;
    }
    const preset: ButtonProfilePreset = {
      id: `btn-${Date.now().toString(36)}`,
      name,
      description: 'Saved 8-button software blueprint.',
      mappings: cloneMappings(mappings),
      updatedAt: new Date().toISOString(),
    };
    await onUpdateButtonPresets([...buttonPresets, preset]);
    setNewPresetName('');
    onToast('success', 'Button Profile Saved', `"${name}" saved locally.`);
  };

  const handleLoadButtonPreset = (preset: ButtonProfilePreset) => {
    setMappings(cloneMappings(preset.mappings));
    setDirty(true);
    onToast('info', 'Button Profile Loaded', `Loaded "${preset.name}". Click Save to persist to ${activeProfile.name}.`);
  };

  return (
    <div className="space-y-5 mfx-page-enter">
      {/* Honesty Notice & Action Bar */}
      <section className="mfx-card p-4 lg:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-semibold text-zinc-100">
              Software Profile Blueprint · Onboard Programming Unverified
            </div>
            <p className="text-zinc-400 mt-0.5 max-w-2xl leading-relaxed">
              This editor configures local button profiles for the published 8-button GM333 layout. Direct onboard mouse memory programming is not claimed or executed until physical GM333 HID remapping is verified.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={handleRestoreDefaults} className="mfx-btn mfx-btn-secondary">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Defaults</span>
          </button>
          <button type="button" onClick={handleSave} className="mfx-btn mfx-btn-primary">
            <Save className="w-3.5 h-3.5" />
            <span>{dirty ? 'Save Configuration*' : 'Save Configuration'}</span>
          </button>
        </div>
      </section>

      {/* Main Split: Interactive GM333 Button Map + Assignment Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Interactive Mouse Visual */}
        <section className="xl:col-span-5 mfx-card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">GM333 Physical Layout</h3>
              <p className="text-[11.5px] text-zinc-500">Click any button (1–8) to inspect or remap</p>
            </div>
            <span className="text-[11px] font-mono text-zinc-500">8 KEYS</span>
          </div>

          <div className="flex-1 rounded-xl bg-[#0a0b0f] border border-white/[0.06] py-5 px-4 flex items-center justify-center">
            <div className="w-64 h-80">
              <Gm333Svg
                mode="buttons"
                selectedButtonKey={selectedKey}
                onSelectButton={setSelectedKey}
              />
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2 text-[11px] text-zinc-500">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Layout based on published ANT Esports GM333 specs (thumb &amp; ring rests, Fire key, DPI &amp; RGB switches).</span>
          </div>
        </section>

        {/* Right: Selected Button Inspector + Full 8-Button Roster */}
        <div className="xl:col-span-7 space-y-5">
          {/* Selected Button Editor */}
          <section className="mfx-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-mono text-zinc-500">
                  BUTTON {selectedButton.buttonIndex} OF 8
                </div>
                <h3 className="text-base font-semibold text-zinc-100 mt-0.5">
                  {selectedButton.physicalLabel}
                </h3>
              </div>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full mfx-accent-pill">
                BLUEPRINT ONLY
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="btn-action-select" className="text-xs text-zinc-400 font-medium">
                  Assigned Action
                </label>
                <select
                  id="btn-action-select"
                  value={selectedButton.actionType}
                  onChange={(e) =>
                    handleActionTypeChange(
                      selectedButton.buttonIndex,
                      e.target.value as ButtonActionType
                    )
                  }
                  className="mfx-input w-full"
                >
                  {BUTTON_ACTION_OPTIONS.map((opt) => (
                    <option key={opt.type} value={opt.type}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {selectedButton.actionType === 'shortcut' && (
                <div className="space-y-1.5">
                  <label htmlFor="btn-shortcut-input" className="text-xs text-zinc-400 font-medium">
                    Keyboard Shortcut
                  </label>
                  <select
                    id="btn-shortcut-input"
                    value={selectedButton.customValue || SHORTCUT_PRESETS[0]}
                    onChange={(e) =>
                      handleCustomValueChange(selectedButton.buttonIndex, e.target.value)
                    }
                    className="mfx-input w-full font-mono"
                  >
                    {SHORTCUT_PRESETS.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedButton.actionType === 'multimedia' && (
                <div className="space-y-1.5">
                  <label htmlFor="btn-media-select" className="text-xs text-zinc-400 font-medium">
                    Multimedia Action
                  </label>
                  <select
                    id="btn-media-select"
                    value={selectedButton.customValue || MULTIMEDIA_ACTIONS[0]}
                    onChange={(e) =>
                      handleCustomValueChange(selectedButton.buttonIndex, e.target.value)
                    }
                    className="mfx-input w-full"
                  >
                    {MULTIMEDIA_ACTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedButton.actionType !== 'shortcut' &&
                selectedButton.actionType !== 'multimedia' && (
                  <div className="space-y-1.5">
                    <span className="block text-xs text-zinc-400 font-medium">
                      Current Mapping
                    </span>
                    <div className="mfx-input text-zinc-300 bg-[#0d0e13]">
                      {selectedButton.assignedAction}
                    </div>
                  </div>
                )}
            </div>

            {selectedButton.keyId === 'left' && (
              <div className="flex items-center gap-2 text-xs text-zinc-400 pt-2 border-t border-white/[0.06]">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Left-Click protection ensures at least one button remains assigned to primary Left Click.</span>
              </div>
            )}
          </section>

          {/* All 8 Buttons List */}
          <section className="mfx-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-zinc-100">All Button Assignments</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {mappings.map((btn) => {
                const active = btn.keyId === selectedKey;
                return (
                  <button
                    key={btn.buttonIndex}
                    type="button"
                    onClick={() => setSelectedKey(btn.keyId)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                        : 'border-white/[0.06] bg-[#161820] hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500">
                      <span>BTN {btn.buttonIndex}</span>
                      <span>LOCAL</span>
                    </div>
                    <div className="text-xs font-medium text-zinc-200 mt-0.5 truncate">
                      {btn.physicalLabel.split('—')[1]?.trim() || btn.physicalLabel}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                      {btn.assignedAction}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Button Profiles */}
          <section className="mfx-card p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-100">Button Profiles</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Save current layout as..."
                  maxLength={36}
                  className="mfx-input py-1.5 text-xs w-48"
                />
                <button type="button" onClick={handleSaveButtonPreset} className="mfx-btn mfx-btn-secondary py-1.5">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {buttonPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleLoadButtonPreset(preset)}
                  className="px-3 py-1.5 rounded-lg border border-white/[0.08] bg-[#161820] hover:border-white/20 text-xs text-zinc-200 transition-colors cursor-pointer"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
