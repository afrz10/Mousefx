import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  Info,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AccentColorId,
  AppEventLevel,
  AppSettings,
  ModuleId,
  MouseProfile,
} from '../types/mousefx';
import {
  APP_DEVELOPER,
  APP_NAME,
  APP_REPO_URL,
  APP_VERSION,
  TARGET_PID_HEX,
  TARGET_VID_HEX,
} from '../services/device/DeviceProtocol';
import {
  DEFAULT_APP_SETTINGS,
  getStorageFootprintBytes,
  validateImportedSettings,
} from '../services/storage/StorageManager';
import { AVAILABLE_LANGUAGES } from '../utils/i18n';
import { triggerFileDownload } from '../utils/download';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface SettingsPageProps {
  settings: AppSettings;
  profiles: MouseProfile[];
  storagePath: string;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onFactoryReset: () => Promise<void>;
  onToast: (level: AppEventLevel, title: string, description?: string) => void;
}

const ACCENT_OPTIONS: Array<{ id: AccentColorId; label: string; swatch: string }> = [
  { id: 'blue', label: 'Steel Blue', swatch: '#3b82f6' },
  { id: 'cyan', label: 'Ice Cyan', swatch: '#06b6d4' },
  { id: 'emerald', label: 'Muted Emerald', swatch: '#10b981' },
  { id: 'amber', label: 'Warm Amber', swatch: '#f59e0b' },
  { id: 'silver', label: 'Monochrome Silver', swatch: '#d4d4d8' },
];

const STARTUP_VIEWS: Array<{ id: ModuleId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'rgb-studio', label: 'RGB Studio' },
  { id: 'button-studio', label: 'Button Studio' },
  { id: 'dpi-performance', label: 'DPI & Performance' },
  { id: 'click-lab', label: 'Click Lab' },
  { id: 'device-manager', label: 'Device Manager' },
  { id: 'profiles', label: 'Profiles' },
  { id: 'diagnostics', label: 'Diagnostics' },
  { id: 'settings', label: 'Settings' },
];

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  profiles,
  storagePath,
  onUpdateSettings,
  onFactoryReset,
  onToast,
}) => {
  const [confirmAction, setConfirmAction] = useState<'reset-settings' | 'factory-reset' | null>(null);
  const footprint = getStorageFootprintBytes();

  const updateField = async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    const next = { ...settings, [key]: value };
    await onUpdateSettings(next);

    if (key === 'launchAtWindowsLogin' && typeof value === 'boolean') {
      if (window.mousefxIPC?.setWindowsStartup) {
        const res = await window.mousefxIPC.setWindowsStartup(value);
        if (!res.ok && res.error) {
          onToast('info', 'Windows Startup Note', res.error);
        } else {
          onToast('success', 'Startup Updated', value ? 'Enabled launch at Windows login.' : 'Disabled launch at Windows login.');
        }
      }
    }
  };

  const handleOpenRepo = async () => {
    if (window.mousefxIPC?.openExternalUrl) {
      const res = await window.mousefxIPC.openExternalUrl(APP_REPO_URL);
      if (!res.ok) onToast('error', 'Failed to Open Link', res.error);
      return;
    }
    window.open(APP_REPO_URL, '_blank', 'noopener,noreferrer');
  };

  const handleExportSettings = () => {
    triggerFileDownload(
      `mousefx-settings-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          appVersion: APP_VERSION,
          settings,
        },
        null,
        2
      ),
      'application/json;charset=utf-8'
    );
    onToast('success', 'Settings Exported', 'Settings JSON file downloaded.');
  };

  const handleImportSettings = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = validateImportedSettings(parsed);
        if (!res.settings) {
          onToast('error', 'Invalid Settings File', res.error);
          return;
        }
        await onUpdateSettings(res.settings);
        onToast('success', 'Settings Imported', 'Application preferences restored from JSON.');
      } catch (err) {
        onToast(
          'error',
          'Import Failed',
          `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirm = async () => {
    if (confirmAction === 'reset-settings') {
      await onUpdateSettings({ ...DEFAULT_APP_SETTINGS });
      onToast('success', 'Settings Reset', 'Preferences reset to defaults; profiles preserved.');
    } else if (confirmAction === 'factory-reset') {
      await onFactoryReset();
    }
    setConfirmAction(null);
  };

  return (
    <div className="space-y-5 mfx-page-enter">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* General */}
        <section className="xl:col-span-6 mfx-card p-5 space-y-5">
          <h2 className="text-sm font-semibold text-zinc-100 pb-3 border-b border-white/[0.06]">
            General
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="startup-view-select" className="text-xs font-medium text-zinc-400">
                Launch View
              </label>
              <select
                id="startup-view-select"
                value={settings.startupModule}
                onChange={(e) => updateField('startupModule', e.target.value as ModuleId)}
                className="mfx-input w-full"
              >
                {STARTUP_VIEWS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="language-select" className="text-xs font-medium text-zinc-400">
                Language
              </label>
              <select
                id="language-select"
                value={settings.language}
                onChange={() => updateField('language', 'en')}
                className="mfx-input w-full"
              >
                {AVAILABLE_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3.5 pt-2 border-t border-white/[0.06]">
            {(
              [
                {
                  key: 'minimizeToTray' as const,
                  title: 'Minimize to System Tray',
                  desc: 'Closing the window hides MOUSEFX to the tray instead of exiting.',
                },
                {
                  key: 'startMinimizedToTray' as const,
                  title: 'Start Minimized to Tray',
                  desc: 'Launch quietly in the background tray on startup.',
                },
                {
                  key: 'launchAtWindowsLogin' as const,
                  title: 'Start with Windows',
                  desc: 'Optional standard-user login item via Electron (Windows 10/11).',
                },
                {
                  key: 'autoScanOnLaunch' as const,
                  title: 'Scan USB Devices on Launch',
                  desc: 'Automatically check for VID 0x30FA / PID 0x1440 at startup.',
                },
                {
                  key: 'autoWatchDevices' as const,
                  title: 'Watch for Device Reconnection',
                  desc: 'Periodic low-overhead check inside the desktop app when visible.',
                },
                {
                  key: 'confirmProfileDeletion' as const,
                  title: 'Confirm Destructive Actions',
                  desc: 'Ask for confirmation before deleting saved profiles.',
                },
              ] as const
            ).map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-zinc-200">{item.title}</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">{item.desc}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings[item.key])}
                  aria-label={item.title}
                  data-checked={Boolean(settings[item.key])}
                  onClick={() => updateField(item.key, !settings[item.key])}
                  className="mfx-toggle"
                >
                  <span className="mfx-toggle-thumb" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="bounce-ms-slider" className="text-zinc-300 font-medium">
                Click Lab Bounce Alert Threshold
              </label>
              <span className="font-mono text-zinc-400">
                &lt; {settings.doubleClickFaultThresholdMs} ms
              </span>
            </div>
            <input
              id="bounce-ms-slider"
              type="range"
              min={15}
              max={90}
              step={5}
              value={settings.doubleClickFaultThresholdMs}
              onChange={(e) =>
                updateField('doubleClickFaultThresholdMs', Number(e.target.value))
              }
              className="mfx-slider"
            />
          </div>
        </section>

        {/* Appearance + Data */}
        <div className="xl:col-span-6 space-y-5">
          <section className="mfx-card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-100 pb-3 border-b border-white/[0.06]">
              Appearance
            </h2>

            <div className="flex items-center justify-between text-xs">
              <div>
                <div className="font-medium text-zinc-200">Interface Theme</div>
                <div className="text-[11px] text-zinc-500 mt-0.5">Precision dark graphite surface</div>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/[0.08] font-mono text-[11px] text-zinc-300">
                Dark
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-zinc-300">Accent Colour</div>
              <div className="flex flex-wrap gap-2">
                {ACCENT_OPTIONS.map((opt) => {
                  const active = settings.accentColor === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateField('accentColor', opt.id)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-zinc-100'
                          : 'border-white/[0.06] bg-[#161820] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ background: opt.swatch }}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/[0.06]">
              <div>
                <div className="text-xs font-medium text-zinc-200">Reduce Animations</div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  Minimizes transitions and pauses dynamic lighting animations.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.reducedMotion}
                aria-label="Reduce Animations"
                data-checked={settings.reducedMotion}
                onClick={() => updateField('reducedMotion', !settings.reducedMotion)}
                className="mfx-toggle"
              >
                <span className="mfx-toggle-thumb" />
              </button>
            </div>
          </section>

          <section className="mfx-card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-100 pb-3 border-b border-white/[0.06]">
              Data &amp; Local Storage
            </h2>

            <div className="mfx-panel p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Total footprint</span>
                <span className="font-mono text-zinc-200">
                  {footprint.totalBytes.toLocaleString()} bytes
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Stored profiles</span>
                <span className="font-mono text-zinc-300">{profiles.length}</span>
              </div>
              <div className="pt-1.5 border-t border-white/[0.05] text-[11px] font-mono text-zinc-500 truncate">
                {storagePath}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button type="button" onClick={handleExportSettings} className="mfx-btn mfx-btn-secondary">
                <Download className="w-3.5 h-3.5" />
                <span>Export Settings</span>
              </button>

              <label className="mfx-btn mfx-btn-secondary cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Import Settings</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportSettings}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={() => setConfirmAction('reset-settings')}
                className="mfx-btn mfx-btn-secondary"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Settings</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction('factory-reset')}
                className="mfx-btn mfx-btn-danger"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Factory Reset All</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* About MOUSEFX */}
      <section className="mfx-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Info className="w-4 h-4 text-zinc-400" />
            <span>About {APP_NAME}</span>
            <span className="font-mono text-xs text-zinc-500">v{APP_VERSION}</span>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed max-w-2xl">
            Offline desktop customization and diagnostic software for the ANT Esports GM333 gaming mouse (provisional VID 0x{TARGET_VID_HEX} / PID 0x{TARGET_PID_HEX}). Built by <span className="text-zinc-200 font-medium">{APP_DEVELOPER}</span>.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onToast(
                'info',
                `${APP_NAME} v${APP_VERSION}`,
                `Offline desktop build · Target VID 0x${TARGET_VID_HEX} / PID 0x${TARGET_PID_HEX} · Read-Only Hardware Safety Lock.`
              )
            }
            className="mfx-btn mfx-btn-secondary"
          >
            <Info className="w-3.5 h-3.5" />
            <span>App Info</span>
          </button>
          <button type="button" onClick={handleOpenRepo} className="mfx-btn mfx-btn-secondary">
            <ExternalLink className="w-3.5 h-3.5" />
            <span>GitHub Repository</span>
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmAction !== null}
        title={
          confirmAction === 'factory-reset'
            ? 'Factory Reset All Data?'
            : 'Reset Application Settings?'
        }
        description={
          confirmAction === 'factory-reset'
            ? 'This permanently removes all custom profiles, RGB presets, button presets, and settings, restoring the default baseline.'
            : 'Application preferences will be restored to defaults. Your saved profiles and presets will be preserved.'
        }
        confirmLabel={confirmAction === 'factory-reset' ? 'Factory Reset' : 'Reset Settings'}
        destructive={confirmAction === 'factory-reset'}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
