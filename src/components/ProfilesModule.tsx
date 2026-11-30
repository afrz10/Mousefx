import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Layers,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DetectedHardwareDevice,
  MouseProfile,
} from '../types/mousefx';
import {
  DEFAULT_BUTTON_MAPPINGS,
  DEFAULT_RGB_CONFIG,
} from '../services/configurationStorage';
import { TARGET_PID_HEX, TARGET_VID_HEX } from '../services/deviceCompatibility';
import { triggerFileDownload } from '../services/diagnosticService';
import { gm333ProtocolDriver, HardwareCommandResult } from '../services/hardwareCommunication';

interface ProfilesModuleProps {
  profiles: MouseProfile[];
  activeProfileId: string;
  targetDevice: DetectedHardwareDevice | null;
  confirmDeletion: boolean;
  onSelectActiveProfile: (id: string) => void;
  onUpdateProfiles: (nextProfiles: MouseProfile[], nextActiveId?: string) => void;
}

const AVAILABLE_BUTTON_ACTIONS = [
  'Primary Click (Mandatory)',
  'Secondary Context Click',
  'Middle Click / Auto-Scroll',
  'Browser Back',
  'Browser Forward',
  'Hardware DPI Loop (Onboard)',
  'Play / Pause Media',
  'Volume Up',
  'Volume Down',
  'Mute Audio',
  'Disabled (Unassigned)',
];

export const ProfilesModule: React.FC<ProfilesModuleProps> = ({
  profiles,
  activeProfileId,
  targetDevice,
  confirmDeletion,
  onSelectActiveProfile,
  onUpdateProfiles,
}) => {
  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const [selectedEditId, setSelectedEditId] = useState<string>(activeProfile.id);
  const [draftName, setDraftName] = useState<string>(activeProfile.name);
  const [draftDesc, setDraftDesc] = useState<string>(activeProfile.description);
  const [draftDpiStages, setDraftDpiStages] = useState<number[]>(activeProfile.dpiStages);
  const [draftActiveDpiIdx, setDraftActiveDpiIdx] = useState<number>(
    activeProfile.activeDpiStageIndex
  );
  const [draftPollingHz, setDraftPollingHz] = useState<125 | 250 | 500 | 1000>(
    activeProfile.pollingRateHz
  );
  const [draftButtons, setDraftButtons] = useState(activeProfile.buttonMappings);
  const [pendingDeleteConfirmId, setPendingDeleteConfirmId] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<HardwareCommandResult | null>(null);
  const [saveSuccessFlash, setSaveSuccessFlash] = useState<boolean>(false);

  const selectedProfile =
    profiles.find((p) => p.id === selectedEditId) || activeProfile;

  useEffect(() => {
    setDraftName(selectedProfile.name);
    setDraftDesc(selectedProfile.description);
    setDraftDpiStages([...selectedProfile.dpiStages]);
    setDraftActiveDpiIdx(selectedProfile.activeDpiStageIndex);
    setDraftPollingHz(selectedProfile.pollingRateHz);
    setDraftButtons(selectedProfile.buttonMappings.map((b) => ({ ...b })));
    setPendingDeleteConfirmId(null);
  }, [selectedProfile.id]);

  // 1. CREATE
  const handleCreateProfile = () => {
    const now = new Date().toISOString();
    const newProfile: MouseProfile = {
      id: `profile-${Date.now().toString(36)}`,
      name: `GM333 Custom Profile #${profiles.length + 1}`,
      description: 'Custom local configuration profile for ANT Esports GM333.',
      createdAt: now,
      updatedAt: now,
      targetVidHex: TARGET_VID_HEX,
      targetPidHex: TARGET_PID_HEX,
      dpiStages: [800, 1200, 1600, 2400, 3200, 4800],
      activeDpiStageIndex: 1,
      pollingRateHz: 1000,
      rgb: { ...DEFAULT_RGB_CONFIG },
      buttonMappings: DEFAULT_BUTTON_MAPPINGS.map((b) => ({ ...b })),
    };

    const next = [...profiles, newProfile];
    onUpdateProfiles(next, newProfile.id);
    setSelectedEditId(newProfile.id);
  };

  // 2. SAVE (including RENAME & parameters)
  const handleSaveSelectedProfile = async () => {
    const trimmedName = draftName.trim() || 'Untitled GM333 Profile';
    const updatedProfile: MouseProfile = {
      ...selectedProfile,
      name: trimmedName,
      description: draftDesc.trim(),
      updatedAt: new Date().toISOString(),
      dpiStages: draftDpiStages,
      activeDpiStageIndex: draftActiveDpiIdx,
      pollingRateHz: draftPollingHz,
      buttonMappings: draftButtons,
    };

    const next = profiles.map((p) => (p.id === updatedProfile.id ? updatedProfile : p));
    onUpdateProfiles(next);

    const hwResult = await gm333ProtocolDriver.attemptApplyProfileToHardware(
      updatedProfile,
      targetDevice
    );
    setStatusFeedback(hwResult);
    setSaveSuccessFlash(true);
    window.setTimeout(() => setSaveSuccessFlash(false), 2000);
  };

  // 3. DUPLICATE
  const handleDuplicateProfile = (profileToCopy: MouseProfile) => {
    const now = new Date().toISOString();
    const copy: MouseProfile = {
      ...profileToCopy,
      id: `profile-${Date.now().toString(36)}`,
      name: `${profileToCopy.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
      dpiStages: [...profileToCopy.dpiStages],
      rgb: { ...profileToCopy.rgb },
      buttonMappings: profileToCopy.buttonMappings.map((b) => ({ ...b })),
      isBuiltInDefault: false,
    };
    const next = [...profiles, copy];
    onUpdateProfiles(next, copy.id);
    setSelectedEditId(copy.id);
  };

  // 4. DELETE
  const handleDeleteProfile = (idToDelete: string) => {
    if (profiles.length <= 1) return;

    if (confirmDeletion && pendingDeleteConfirmId !== idToDelete) {
      setPendingDeleteConfirmId(idToDelete);
      return;
    }

    const remaining = profiles.filter((p) => p.id !== idToDelete);
    const nextActive =
      activeProfileId === idToDelete ? remaining[0].id : activeProfileId;
    onUpdateProfiles(remaining, nextActive);
    if (selectedEditId === idToDelete) {
      setSelectedEditId(remaining[0].id);
    }
    setPendingDeleteConfirmId(null);
  };

  // 5. LOAD (Activate profile)
  const handleLoadProfile = async (profileToLoad: MouseProfile) => {
    onSelectActiveProfile(profileToLoad.id);
    setSelectedEditId(profileToLoad.id);
    const hwResult = await gm333ProtocolDriver.attemptApplyProfileToHardware(
      profileToLoad,
      targetDevice
    );
    setStatusFeedback(hwResult);
  };

  const handleDpiValueChange = (stageIdx: number, value: number) => {
    const clamped = Math.max(200, Math.min(12800, Math.round(value / 100) * 100));
    setDraftDpiStages((prev) =>
      prev.map((v, i) => (i === stageIdx ? clamped : v))
    );
  };

  const handleButtonActionChange = (buttonIndex: number, newAction: string) => {
    setDraftButtons((prev) =>
      prev.map((b) =>
        b.buttonIndex === buttonIndex ? { ...b, assignedAction: newAction } : b
      )
    );
  };

  const handleExportSelectedJson = () => {
    const filename = `mousefx-profile-${selectedProfile.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.json`;
    triggerFileDownload(
      filename,
      JSON.stringify(selectedProfile, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleImportProfileJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<MouseProfile>;
        if (parsed && typeof parsed.name === 'string') {
          const now = new Date().toISOString();
          const imported: MouseProfile = {
            id: `profile-${Date.now().toString(36)}`,
            name: `${parsed.name.trim()} (Imported)`,
            description: parsed.description || 'Imported JSON configuration profile.',
            createdAt: now,
            updatedAt: now,
            targetVidHex: TARGET_VID_HEX,
            targetPidHex: TARGET_PID_HEX,
            dpiStages: Array.isArray(parsed.dpiStages)
              ? parsed.dpiStages
              : [800, 1200, 1600, 2400],
            activeDpiStageIndex:
              typeof parsed.activeDpiStageIndex === 'number'
                ? parsed.activeDpiStageIndex
                : 0,
            pollingRateHz:
              parsed.pollingRateHz === 125 ||
              parsed.pollingRateHz === 250 ||
              parsed.pollingRateHz === 500 ||
              parsed.pollingRateHz === 1000
                ? parsed.pollingRateHz
                : 1000,
            rgb: parsed.rgb ? { ...DEFAULT_RGB_CONFIG, ...parsed.rgb } : DEFAULT_RGB_CONFIG,
            buttonMappings: Array.isArray(parsed.buttonMappings)
              ? parsed.buttonMappings
              : DEFAULT_BUTTON_MAPPINGS,
          };
          const next = [...profiles, imported];
          onUpdateProfiles(next, imported.id);
          setSelectedEditId(imported.id);
        }
      } catch {
        // invalid json ignored safely
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span className="font-medium text-emerald-600 dark:text-emerald-400">
              Verified Local Persistence
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {profiles.length} Stored Profile(s)
            </span>
            <span aria-hidden="true">·</span>
            <span>Active: {activeProfile.name}</span>
          </div>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">
            Configuration Profiles Manager
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
            Create, save, rename, duplicate, delete, and load local device profiles. Profiles store
            RGB Studio presets, DPI stages, and button layouts locally on disk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0">
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImportProfileJson}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={handleExportSelectedJson}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Selected</span>
          </button>

          <button
            type="button"
            onClick={handleCreateProfile}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Profile</span>
          </button>
        </div>
      </section>

      {statusFeedback && (
        <div className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl px-5 py-3.5 text-xs flex items-center justify-between gap-4">
          <div className="text-neutral-600 dark:text-neutral-300">
            <span className="font-semibold text-neutral-900 dark:text-neutral-100">
              {statusFeedback.title}:
            </span>{' '}
            {statusFeedback.message}
          </div>
          <span className="font-mono tabular-nums text-neutral-400 shrink-0">
            {new Date(statusFeedback.timestamp).toLocaleTimeString()}
          </span>
        </div>
      )}

      {/* Main Split: Left Profile Roster (5 cols) + Right Profile Editor (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 5 Cols: Profile List & Load/Duplicate/Delete Actions */}
        <section className="lg:col-span-5 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-[#232834]">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Saved Profiles ({profiles.length})
              </h2>
              <Layers className="w-4 h-4 text-sky-500" />
            </div>

            <div className="mt-4 space-y-3">
              {profiles.map((prof) => {
                const isActive = prof.id === activeProfileId;
                const isSelected = prof.id === selectedProfile.id;
                const isConfirmingDelete = pendingDeleteConfirmId === prof.id;

                return (
                  <div
                    key={prof.id}
                    onClick={() => setSelectedEditId(prof.id)}
                    className={`rounded-xl border p-4 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-sky-500 bg-sky-500/5 dark:bg-[#181E2C]'
                        : 'border-neutral-200 dark:border-[#232834] bg-neutral-50/60 dark:bg-[#10131A] hover:border-neutral-300 dark:hover:border-[#2E3646]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-xs shrink-0 border border-black/20"
                            style={{ backgroundColor: prof.rgb.hex }}
                          />
                          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                            {prof.name}
                          </h3>
                        </div>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 line-clamp-2">
                          {prof.description || 'No description'}
                        </p>
                      </div>

                      {isActive && (
                        <span className="text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                          ACTIVE
                        </span>
                      )}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-neutral-200/70 dark:border-[#232834] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                        {prof.dpiStages[prof.activeDpiStageIndex] || 1200} DPI ·{' '}
                        {prof.rgb.mode.toUpperCase()}
                      </span>

                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!isActive && (
                          <button
                            type="button"
                            onClick={() => handleLoadProfile(prof)}
                            className="px-2.5 py-1 text-xs font-semibold rounded bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer"
                          >
                            Load
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDuplicateProfile(prof)}
                          title="Duplicate profile"
                          className="p-1.5 rounded bg-neutral-200/70 dark:bg-[#1E2433] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-300 dark:hover:bg-[#283044] transition-colors cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        {profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteProfile(prof.id)}
                            title="Delete profile"
                            className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                              isConfirmingDelete
                                ? 'bg-rose-600 text-white'
                                : 'bg-neutral-200/70 dark:bg-[#1E2433] text-rose-500 hover:bg-rose-500/15'
                            }`}
                          >
                            {isConfirmingDelete ? (
                              'Confirm?'
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-[#232834] text-xs text-neutral-500 dark:text-neutral-400">
            Select any profile card above to rename, customize stages, or load it as the active
            configuration.
          </div>
        </section>

        {/* Right 7 Cols: Profile Rename, DPI Stages, Polling Preference & Button Assignments */}
        <section className="lg:col-span-7 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-[#232834]">
            <div className="flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-sky-500" />
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Edit Profile: {selectedProfile.name}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {selectedProfile.id !== activeProfileId && (
                <button
                  type="button"
                  onClick={() => handleLoadProfile(selectedProfile)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 transition-colors cursor-pointer"
                >
                  Load as Active
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveSelectedProfile}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer"
              >
                {saveSuccessFlash ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Rename & Description */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name-input"
                className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1.5"
              >
                Profile Name (Rename)
              </label>
              <input
                id="profile-name-input"
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-300 dark:border-[#2A303F] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label
                htmlFor="profile-desc-input"
                className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1.5"
              >
                Profile Notes / Description
              </label>
              <input
                id="profile-desc-input"
                type="text"
                value={draftDesc}
                onChange={(e) => setDraftDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-300 dark:border-[#2A303F] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* DPI Stages Table (Staged Locally) */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                Staged DPI Steps (Stored in Local Profile)
              </span>
              <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                Hardware DPI Register Sync Pending Protocol Verification
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {draftDpiStages.map((dpiVal, idx) => {
                const isCurrentStage = idx === draftActiveDpiIdx;
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border p-2.5 ${
                      isCurrentStage
                        ? 'border-sky-500 bg-sky-500/10'
                        : 'border-neutral-200 dark:border-[#232834] bg-neutral-50 dark:bg-[#10131A]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] mb-1.5">
                      <span className="font-mono font-semibold text-neutral-600 dark:text-neutral-400">
                        STAGE {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDraftActiveDpiIdx(idx)}
                        className={`text-[10px] font-semibold cursor-pointer ${
                          isCurrentStage
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-neutral-400 hover:text-neutral-200'
                        }`}
                      >
                        {isCurrentStage ? 'DEFAULT' : 'Set Default'}
                      </button>
                    </div>
                    <input
                      type="number"
                      step={100}
                      min={200}
                      max={12800}
                      value={dpiVal}
                      onChange={(e) => handleDpiValueChange(idx, Number(e.target.value))}
                      className="w-full px-2 py-1 text-xs font-mono tabular-nums font-semibold rounded bg-white dark:bg-[#161B26] border border-neutral-300 dark:border-[#2A303F] text-neutral-900 dark:text-neutral-100"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Target Report Rate & Linked RGB Summary */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-2">
                Target Polling Rate Preference
              </span>
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-neutral-100 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834] rounded-lg">
                {([125, 250, 500, 1000] as const).map((hz) => (
                  <button
                    key={hz}
                    type="button"
                    onClick={() => setDraftPollingHz(hz)}
                    className={`py-1.5 text-xs font-mono tabular-nums font-semibold rounded transition-colors cursor-pointer ${
                      draftPollingHz === hz
                        ? 'bg-white dark:bg-[#1E2433] text-sky-600 dark:text-sky-400'
                        : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                    }`}
                  >
                    {hz}Hz
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-2">
                Linked RGB Studio Preset
              </span>
              <div className="px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-xs border border-black/20"
                    style={{ backgroundColor: selectedProfile.rgb.hex }}
                  />
                  <span className="font-medium text-neutral-900 dark:text-neutral-100 capitalize">
                    {selectedProfile.rgb.mode}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-neutral-500">
                  {selectedProfile.rgb.hex} · {selectedProfile.rgb.brightness}%
                </span>
              </div>
            </div>
          </div>

          {/* Button Assignment Definitions */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834]">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                Button Assignment Blueprint (6-Switch Layout)
              </span>
              <span className="text-[11px] font-mono text-neutral-500">
                Stored in Profile JSON
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {draftButtons.map((btn) => (
                <div
                  key={btn.buttonIndex}
                  className="p-2.5 rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834] flex flex-col gap-1"
                >
                  <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">
                    {btn.physicalLabel}
                  </label>
                  <select
                    value={btn.assignedAction}
                    disabled={btn.buttonIndex === 1}
                    onChange={(e) =>
                      handleButtonActionChange(btn.buttonIndex, e.target.value)
                    }
                    className="text-xs px-2 py-1.5 rounded bg-white dark:bg-[#161B26] border border-neutral-300 dark:border-[#2A303F] text-neutral-900 dark:text-neutral-100 disabled:opacity-60"
                  >
                    {AVAILABLE_BUTTON_ACTIONS.map((act) => (
                      <option key={act} value={act}>
                        {act}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
