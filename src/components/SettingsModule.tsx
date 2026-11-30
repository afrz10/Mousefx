import React, { useState } from 'react';
import {
  Check,
  Database,
  Download,
  HardDrive,
  Info,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  AppSettings,
  ModuleId,
  MouseProfile,
} from '../types/mousefx';
import {
  DEFAULT_APP_SETTINGS,
  getLocalStorageBreakdown,
} from '../services/configurationStorage';
import { TARGET_PID_HEX, TARGET_VID_HEX } from '../services/deviceCompatibility';
import { APP_VERSION, triggerFileDownload } from '../services/diagnosticService';

interface SettingsModuleProps {
  settings: AppSettings;
  profiles: MouseProfile[];
  onUpdateSettings: (next: AppSettings) => void;
  onFactoryResetAll: () => void;
}

const MODULE_OPTIONS: Array<{ id: ModuleId; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'click-lab', label: 'Click Lab' },
  { id: 'diagnostics', label: 'Diagnostics' },
  { id: 'rgb-studio', label: 'RGB Studio' },
  { id: 'profiles', label: 'Profiles' },
  { id: 'compatibility', label: 'Compatibility' },
  { id: 'settings', label: 'Settings' },
];

export const SettingsModule: React.FC<SettingsModuleProps> = ({
  settings,
  profiles,
  onUpdateSettings,
  onFactoryResetAll,
}) => {
  const [confirmFactoryReset, setConfirmFactoryReset] = useState<boolean>(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);

  const storageInfo = getLocalStorageBreakdown();

  const handleToggleChange = (key: keyof AppSettings, value: unknown) => {
    const next = { ...settings, [key]: value } as AppSettings;
    onUpdateSettings(next);

    if (key === 'launchAtWindowsLogin' && typeof value === 'boolean') {
      if (window.mousefxIPC?.setWindowsStartup) {
        window.mousefxIPC.setWindowsStartup(value).catch(() => {});
      }
    }
  };

  const handleResetSettingsOnly = () => {
    onUpdateSettings({ ...DEFAULT_APP_SETTINGS });
    setResetFeedback('Application settings restored to defaults (saved profiles preserved).');
    window.setTimeout(() => setResetFeedback(null), 3000);
  };

  const handleExecuteFactoryReset = () => {
    if (!confirmFactoryReset) {
      setConfirmFactoryReset(true);
      return;
    }
    onFactoryResetAll();
    setConfirmFactoryReset(false);
    setResetFeedback('All profiles and settings were reset to factory baseline.');
    window.setTimeout(() => setResetFeedback(null), 3000);
  };

  const handleExportFullBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      settings,
      profiles,
    };
    triggerFileDownload(
      `mousefx-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span className="font-medium text-neutral-700 dark:text-neutral-300">
              Desktop Preferences &amp; Storage Control
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Build {APP_VERSION}</span>
          </div>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">
            Application Settings &amp; Local Storage
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
            Manage UI theme appearance, Windows startup behavior, local configuration storage, and
            application reset options.
          </p>
        </div>

        {resetFeedback && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="w-3.5 h-3.5" />
            <span>{resetFeedback}</span>
          </div>
        )}
      </section>

      {/* Grid: Theme & Startup Preferences (6 cols) + Local Storage & Reset (6 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 6 Cols: Theme & Startup Preferences */}
        <section className="lg:col-span-6 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-[#232834]">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Theme &amp; Startup Preferences
            </h2>
            <Sliders className="w-4 h-4 text-sky-500" />
          </div>

          {/* Theme Selector */}
          <div>
            <label className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-2">
              Interface Theme
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleToggleChange('theme', 'dark')}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'border-sky-500 bg-sky-500/10 text-sky-500'
                    : 'border-neutral-200 dark:border-[#232834] bg-neutral-50 dark:bg-[#10131A] text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark Graphite (Default)</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleChange('theme', 'light')}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  settings.theme === 'light'
                    ? 'border-sky-500 bg-sky-500/10 text-sky-600'
                    : 'border-neutral-200 dark:border-[#232834] bg-neutral-50 dark:bg-[#10131A] text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light Technical Slate</span>
              </button>
            </div>
          </div>

          {/* Initial Startup Module */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834]">
            <label
              htmlFor="startup-module-select"
              className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1.5"
            >
              Default Startup Module on Launch
            </label>
            <select
              id="startup-module-select"
              value={settings.startupModule}
              onChange={(e) =>
                handleToggleChange('startupModule', e.target.value as ModuleId)
              }
              className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#10131A] border border-neutral-300 dark:border-[#2A303F] text-neutral-900 dark:text-neutral-100"
            >
              {MODULE_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Boolean Startup & Behavior Toggles */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834] space-y-3.5 text-xs">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                  Auto-Scan USB / HID Bus on Startup
                </div>
                <div className="text-neutral-500 dark:text-neutral-400">
                  Automatically enumerate VID 30FA / PID 1440 when MOUSEFX opens
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoScanOnLaunch}
                onChange={(e) =>
                  handleToggleChange('autoScanOnLaunch', e.target.checked)
                }
                className="w-4 h-4 accent-sky-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                  Launch MOUSEFX at Windows 10/11 Login
                </div>
                <div className="text-neutral-500 dark:text-neutral-400">
                  Registers standard user startup item via Electron setLoginItemSettings
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.launchAtWindowsLogin}
                onChange={(e) =>
                  handleToggleChange('launchAtWindowsLogin', e.target.checked)
                }
                className="w-4 h-4 accent-sky-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                  Start Minimized to Windows System Tray
                </div>
                <div className="text-neutral-500 dark:text-neutral-400">
                  Keeps background telemetry idle until opened from the tray
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.startMinimizedToTray}
                onChange={(e) =>
                  handleToggleChange('startMinimizedToTray', e.target.checked)
                }
                className="w-4 h-4 accent-sky-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                  Confirm Before Deleting Profiles
                </div>
                <div className="text-neutral-500 dark:text-neutral-400">
                  Require secondary click confirmation before removing a saved profile
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.confirmProfileDeletion}
                onChange={(e) =>
                  handleToggleChange('confirmProfileDeletion', e.target.checked)
                }
                className="w-4 h-4 accent-sky-500 cursor-pointer"
              />
            </label>
          </div>

          {/* Click Lab Debounce Fault Threshold */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label
                htmlFor="bounce-threshold-slider"
                className="font-semibold text-neutral-800 dark:text-neutral-200"
              >
                Click Lab Switch Chatter Fault Threshold
              </label>
              <span className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                &lt; {settings.doubleClickFaultThresholdMs} ms
              </span>
            </div>
            <input
              id="bounce-threshold-slider"
              type="range"
              min={15}
              max={90}
              step={5}
              value={settings.doubleClickFaultThresholdMs}
              onChange={(e) =>
                handleToggleChange(
                  'doubleClickFaultThresholdMs',
                  Number(e.target.value)
                )
              }
              className="w-full accent-sky-500 cursor-pointer"
            />
          </div>
        </section>

        {/* Right 6 Cols: Local Storage & Reset Controls */}
        <section className="lg:col-span-6 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-[#232834]">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Local Configuration Storage &amp; Reset
              </h2>
              <Database className="w-4 h-4 text-sky-500" />
            </div>

            {/* Storage Breakdown */}
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#10131A] border border-neutral-200 dark:border-[#232834] space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-sky-500" />
                  <span>Total Local Storage Footprint</span>
                </span>
                <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                  {storageInfo.totalBytes.toLocaleString()} bytes
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">
                  Profiles Store ({storageInfo.profileCount} profiles)
                </span>
                <span className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                  {storageInfo.profilesBytes.toLocaleString()} bytes
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">
                  Preferences Store
                </span>
                <span className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                  {storageInfo.settingsBytes.toLocaleString()} bytes
                </span>
              </div>

              <div className="pt-2 border-t border-neutral-200 dark:border-[#232834] text-[11px] font-mono text-neutral-500">
                Location: {storageInfo.storageLocationDescription}
              </div>
            </div>

            {/* Backup & Reset Buttons */}
            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={handleExportFullBackup}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Complete Configuration Backup (.JSON)</span>
              </button>

              <button
                type="button"
                onClick={handleResetSettingsOnly}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Application Settings Only (Keep Profiles)</span>
              </button>

              <button
                type="button"
                onClick={handleExecuteFactoryReset}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  confirmFactoryReset
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {confirmFactoryReset
                    ? 'Click Again to Confirm Full Factory Reset (Profiles & Settings)'
                    : 'Factory Reset All Profiles & Local Storage'}
                </span>
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834] text-xs text-neutral-500 dark:text-neutral-400">
            Zero cloud sync or external database writes. All data stays strictly on your local
            machine.
          </div>
        </section>
      </div>

      {/* About MOUSEFX Section */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-[#232834]">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-sky-500" />
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              About MOUSEFX Desktop Utility
            </h2>
          </div>
          <span className="text-xs font-mono tabular-nums text-neutral-500">
            Version {APP_VERSION}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div>
            <div className="font-semibold text-neutral-900 dark:text-neutral-100">
              Product &amp; Target Device
            </div>
            <p className="text-neutral-600 dark:text-neutral-400 mt-1">
              MOUSEFX is a modular Windows 10/11 desktop customization, switch testing, and hardware
              diagnostic utility engineered for the{' '}
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                ANT Esports GM333
              </span>{' '}
              (Provisional VID <span className="font-mono">{TARGET_VID_HEX}</span>, PID{' '}
              <span className="font-mono">{TARGET_PID_HEX}</span>).
            </p>
          </div>

          <div>
            <div className="font-semibold text-neutral-900 dark:text-neutral-100">
              Technology Architecture
            </div>
            <p className="text-neutral-600 dark:text-neutral-400 mt-1">
              Built with Electron, React 19, TypeScript, Vite, and Node.js. Separates frontend UI,
              device detection, compatibility evaluation, diagnostic services, configuration
              storage, and hardware transport into isolated modules.
            </p>
          </div>

          <div>
            <div className="font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Security &amp; Honesty Commitment</span>
            </div>
            <p className="text-neutral-600 dark:text-neutral-400 mt-1">
              Context isolation enabled, renderer Node integration disabled, standard user execution
              (no admin elevation), zero keystroke logging, zero outbound network telemetry, and no
              faked hardware responses.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
