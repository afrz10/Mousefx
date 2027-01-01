import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppEventLevel,
  DetectedHardwareDevice,
  MouseProfile,
  ProfileCategory,
} from '../types/mousefx';
import {
  createNewProfile,
  duplicateProfile,
  PROFILE_CATEGORIES,
  validateAndNormalizeProfile,
} from '../services/profiles/ProfileManager';
import { gm333Driver } from '../services/device/GM333Driver';
import { triggerFileDownload } from '../utils/download';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface ProfilesPageProps {
  profiles: MouseProfile[];
  activeProfileId: string;
  targetDevice: DetectedHardwareDevice | null;
  confirmDeletion: boolean;
  onSelectActiveProfile: (id: string) => Promise<void>;
  onUpdateProfiles: (next: MouseProfile[], nextActiveId?: string) => Promise<void>;
  onToast: (level: AppEventLevel, title: string, description?: string) => void;
}

export const ProfilesPage: React.FC<ProfilesPageProps> = ({
  profiles,
  activeProfileId,
  targetDevice,
  confirmDeletion,
  onSelectActiveProfile,
  onUpdateProfiles,
  onToast,
}) => {
  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];
  const [selectedId, setSelectedId] = useState(activeProfile.id);
  const selected = profiles.find((p) => p.id === selectedId) || activeProfile;

  const [draftName, setDraftName] = useState(selected.name);
  const [draftCategory, setDraftCategory] = useState<ProfileCategory>(selected.category);
  const [draftDesc, setDraftDesc] = useState(selected.description);
  const [deleteTarget, setDeleteTarget] = useState<MouseProfile | null>(null);

  useEffect(() => {
    setDraftName(selected.name);
    setDraftCategory(selected.category);
    setDraftDesc(selected.description);
  }, [selected.id]);

  const handleCreate = async () => {
    const profile = createNewProfile(`Custom Profile ${profiles.length + 1}`, 'Custom');
    await onUpdateProfiles([...profiles, profile], profile.id);
    setSelectedId(profile.id);
    onToast('success', 'Profile Created', `"${profile.name}" added and activated locally.`);
  };

  const handleSave = async () => {
    const name = draftName.trim();
    if (!name) {
      onToast('warning', 'Profile Name Required', 'Please enter a valid profile name.');
      return;
    }
    const updated: MouseProfile = {
      ...selected,
      name,
      category: draftCategory,
      description: draftDesc.trim(),
      updatedAt: new Date().toISOString(),
    };
    const next = profiles.map((p) => (p.id === updated.id ? updated : p));
    await onUpdateProfiles(next);
    onToast('success', 'Profile Saved', `Updated "${name}" locally.`);
  };

  const handleActivate = async (prof: MouseProfile) => {
    await onSelectActiveProfile(prof.id);
    setSelectedId(prof.id);
    const hw = gm333Driver.applyProfile(prof, targetDevice);
    onToast('info', hw.title, hw.message);
  };

  const handleDuplicate = async (prof: MouseProfile) => {
    const copy = duplicateProfile(prof);
    await onUpdateProfiles([...profiles, copy], copy.id);
    setSelectedId(copy.id);
    onToast('success', 'Profile Duplicated', `Created "${copy.name}".`);
  };

  const requestDelete = async (prof: MouseProfile) => {
    if (profiles.length <= 1) {
      onToast('warning', 'Cannot Delete Last Profile', 'At least one profile must remain.');
      return;
    }
    if (confirmDeletion) {
      setDeleteTarget(prof);
      return;
    }
    await executeDelete(prof);
  };

  const executeDelete = async (prof: MouseProfile) => {
    const remaining = profiles.filter((p) => p.id !== prof.id);
    const nextActive = activeProfileId === prof.id ? remaining[0].id : activeProfileId;
    await onUpdateProfiles(remaining, nextActive);
    if (selectedId === prof.id) setSelectedId(remaining[0].id);
    setDeleteTarget(null);
    onToast('info', 'Profile Deleted', `"${prof.name}" was removed.`);
  };

  const handleExport = (prof: MouseProfile) => {
    const slug = prof.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerFileDownload(
      `mousefx-profile-${slug || 'export'}.json`,
      JSON.stringify(prof, null, 2),
      'application/json;charset=utf-8'
    );
    onToast('success', 'Profile Exported', `Exported "${prof.name}" as JSON.`);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      onToast('error', 'Import Failed', 'Profile JSON file exceeds 512 KB limit.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = validateAndNormalizeProfile(parsed);
        if (!res.profile) {
          onToast('error', 'Invalid Profile File', res.error || 'Could not validate profile JSON.');
          return;
        }
        await onUpdateProfiles([...profiles, res.profile], res.profile.id);
        setSelectedId(res.profile.id);
        onToast('success', 'Profile Imported', `Imported "${res.profile.name}".`);
      } catch (err) {
        onToast(
          'error',
          'Import Failed',
          `Invalid JSON file: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 mfx-page-enter">
      {/* Header Toolbar */}
      <section className="mfx-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            Local Profiles ({profiles.length})
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Profiles bundle RGB preview settings, 6-stage DPI blueprints, and 8-button mappings offline. Automatic game detection is not implemented.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="mfx-btn mfx-btn-secondary cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImport}
              className="sr-only"
            />
          </label>
          <button type="button" onClick={() => handleExport(selected)} className="mfx-btn mfx-btn-secondary">
            <Download className="w-3.5 h-3.5" />
            <span>Export Selected</span>
          </button>
          <button type="button" onClick={handleCreate} className="mfx-btn mfx-btn-primary">
            <Plus className="w-3.5 h-3.5" />
            <span>New Profile</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Roster */}
        <section className="xl:col-span-5 mfx-card p-5 space-y-3">
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {profiles.map((prof) => {
              const isActive = prof.id === activeProfileId;
              const isSelected = prof.id === selected.id;
              const stage = prof.dpiStages[prof.activeDpiStageIndex] || prof.dpiStages[0];

              return (
                <div
                  key={prof.id}
                  onClick={() => setSelectedId(prof.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedId(prof.id);
                  }}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-2.5 ${
                    isSelected
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                      : 'border-white/[0.06] bg-[#161820] hover:border-white/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ background: prof.rgb.hex }}
                        />
                        <span className="text-sm font-medium text-zinc-100 truncate">
                          {prof.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        {prof.category} · {stage?.dpi ?? 1600} DPI · {prof.rgb.mode}
                      </div>
                    </div>
                    {isActive && (
                      <span className="text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 shrink-0">
                        ACTIVE
                      </span>
                    )}
                  </div>

                  <div
                    className="flex items-center justify-end gap-1.5 pt-2 border-t border-white/[0.05]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => handleActivate(prof)}
                        className="mfx-btn mfx-btn-primary py-1 px-2.5 text-[11.5px]"
                      >
                        <Check className="w-3 h-3" />
                        <span>Activate</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDuplicate(prof)}
                      aria-label={`Duplicate ${prof.name}`}
                      className="mfx-btn mfx-btn-ghost py-1 px-2"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDelete(prof)}
                      disabled={profiles.length <= 1}
                      aria-label={`Delete ${prof.name}`}
                      className="mfx-btn mfx-btn-ghost py-1 px-2 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Inspector */}
        <section className="xl:col-span-7 mfx-card p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
            <div>
              <div className="text-[11px] font-mono text-zinc-500">PROFILE DETAILS</div>
              <h3 className="text-base font-semibold text-zinc-100 mt-0.5">{selected.name}</h3>
            </div>
            <button type="button" onClick={handleSave} className="mfx-btn mfx-btn-primary">
              <Save className="w-3.5 h-3.5" />
              <span>Save Changes</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prof-name" className="text-xs font-medium text-zinc-400">
                Profile Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={draftName}
                maxLength={60}
                onChange={(e) => setDraftName(e.target.value)}
                className="mfx-input w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-cat" className="text-xs font-medium text-zinc-400">
                Category
              </label>
              <select
                id="prof-cat"
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value as ProfileCategory)}
                className="mfx-input w-full"
              >
                {PROFILE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-desc" className="text-xs font-medium text-zinc-400">
              Description
            </label>
            <textarea
              id="prof-desc"
              rows={2}
              maxLength={200}
              value={draftDesc}
              onChange={(e) => setDraftDesc(e.target.value)}
              className="mfx-input w-full resize-none"
            />
          </div>

          {/* Read-only Summary of Linked Module Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/[0.06] text-xs">
            <div className="mfx-panel p-3.5 space-y-1">
              <div className="text-zinc-500">RGB Preview</div>
              <div className="flex items-center gap-2 font-medium text-zinc-100 capitalize">
                <span
                  className="w-3 h-3 rounded-xs border border-white/15"
                  style={{ background: selected.rgb.hex }}
                />
                <span>{selected.rgb.mode}</span>
              </div>
              <div className="font-mono text-[11px] text-zinc-500">
                {selected.rgb.hex} · {selected.rgb.brightness}%
              </div>
            </div>

            <div className="mfx-panel p-3.5 space-y-1">
              <div className="text-zinc-500">DPI Stages</div>
              <div className="font-semibold font-mono text-zinc-100">
                {selected.dpiStages[selected.activeDpiStageIndex]?.dpi ?? 1600} DPI
              </div>
              <div className="font-mono text-[11px] text-zinc-500">
                {selected.dpiStages.filter((s) => s.enabled).length} / 6 enabled
              </div>
            </div>

            <div className="mfx-panel p-3.5 space-y-1">
              <div className="text-zinc-500">Buttons</div>
              <div className="font-semibold font-mono text-zinc-100">
                {selected.buttonMappings.length} Keys
              </div>
              <div className="font-mono text-[11px] text-zinc-500">
                Saved locally (Blueprint)
              </div>
            </div>
          </div>

          <div className="text-[11.5px] text-zinc-500 pt-2 border-t border-white/[0.06] flex flex-wrap justify-between gap-2">
            <span>Edit RGB, Buttons, and DPI inside their dedicated studio tabs.</span>
            <span className="font-mono">
              Updated: {new Date(selected.updatedAt).toLocaleString()}
            </span>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Profile?"
        description={`Permanently remove "${deleteTarget?.name || ''}" from local storage?`}
        confirmLabel="Delete Profile"
        destructive
        onConfirm={() => {
          if (deleteTarget) executeDelete(deleteTarget);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
