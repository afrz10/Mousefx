import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  FileSearch,
  Layers,
  LayoutDashboard,
  Palette,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import {
  AppSettings,
  ClickLabSessionMetrics,
  DetectedHardwareDevice,
  DeviceConnectionState,
  ModuleId,
  MouseProfile,
  RgbConfiguration,
} from './types/mousefx';
import {
  INITIAL_CLICK_LAB_METRICS,
  loadActiveProfileId,
  loadProfiles,
  loadSettings,
  resetAllStorageToDefaults,
  saveActiveProfileId,
  saveProfiles,
  saveSettings,
} from './services/configurationStorage';
import {
  TARGET_PID_HEX,
  TARGET_VID_HEX,
} from './services/deviceCompatibility';
import {
  requestWebHidMouseAuthorization,
  scanConnectedHardware,
} from './services/deviceDetection';
import { DashboardModule } from './components/DashboardModule';
import { ClickLabModule } from './components/ClickLabModule';
import { DiagnosticsModule } from './components/DiagnosticsModule';
import { RgbStudioModule } from './components/RgbStudioModule';
import { ProfilesModule } from './components/ProfilesModule';
import { CompatibilityModule } from './components/CompatibilityModule';
import { SettingsModule } from './components/SettingsModule';

interface NavModuleDefinition {
  id: ModuleId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MODULES: NavModuleDefinition[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'click-lab', label: 'Click Lab', shortLabel: 'Click Lab', icon: Activity },
  { id: 'diagnostics', label: 'Diagnostics', shortLabel: 'Diagnostics', icon: FileSearch },
  { id: 'rgb-studio', label: 'RGB Studio', shortLabel: 'RGB Studio', icon: Palette },
  { id: 'profiles', label: 'Profiles', shortLabel: 'Profiles', icon: Layers },
  { id: 'compatibility', label: 'Compatibility', shortLabel: 'Compatibility', icon: Cpu },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Sliders },
];

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [profiles, setProfiles] = useState<MouseProfile[]>(() => loadProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    loadActiveProfileId(loadProfiles())
  );
  const [activeModule, setActiveModule] = useState<ModuleId>(() => settings.startupModule);

  // Device detection state
  const [devices, setDevices] = useState<DetectedHardwareDevice[]>([]);
  const [connectionState, setConnectionState] =
    useState<DeviceConnectionState>('no_hid_enumerated');
  const [targetDevice, setTargetDevice] = useState<DetectedHardwareDevice | null>(null);
  const [lastScanTimestamp, setLastScanTimestamp] = useState<string | null>(null);
  const [scanNotes, setScanNotes] = useState<string[]>([]);
  const [webHidSupported, setWebHidSupported] = useState<boolean>(false);
  const [electronIpcAvailable, setElectronIpcAvailable] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [statusBannerMessage, setStatusBannerMessage] = useState<string | null>(null);

  // Real pointer observation & Click Lab session telemetry
  const [osPointerObserved, setOsPointerObserved] = useState<boolean>(false);
  const [clickLabMetrics, setClickLabMetrics] = useState<ClickLabSessionMetrics>(
    INITIAL_CLICK_LAB_METRICS
  );

  // Sync Dark / Light theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Observe real pointer input once the user actually moves or clicks their mouse
  useEffect(() => {
    const markPointerActive = () => {
      setOsPointerObserved(true);
    };
    window.addEventListener('pointermove', markPointerActive, { once: true, passive: true });
    window.addEventListener('pointerdown', markPointerActive, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointermove', markPointerActive);
      window.removeEventListener('pointerdown', markPointerActive);
    };
  }, []);

  const performHardwareScan = useCallback(async () => {
    setIsScanning(true);
    try {
      const result = await scanConnectedHardware();
      setDevices(result.devices);
      setConnectionState(result.connectionState);
      setTargetDevice(result.targetDevice);
      setLastScanTimestamp(result.scanTimestamp);
      setScanNotes(result.scanNotes);
      setWebHidSupported(result.webHidSupported);
      setElectronIpcAvailable(result.electronIpcAvailable);

      if (result.targetDevice) {
        setStatusBannerMessage(
          `Target ANT Esports GM333 matched on bus (VID ${result.targetDevice.vidHex} / PID ${result.targetDevice.pidHex}). Operating in safe read-only & preview mode.`
        );
      } else if (result.devices.length > 0) {
        setStatusBannerMessage(
          `Enumerated ${result.devices.length} USB/HID device(s). Target VID ${TARGET_VID_HEX} / PID ${TARGET_PID_HEX} was not found among enumerated descriptors.`
        );
      } else {
        setStatusBannerMessage(
          `Bus scan complete: 0 direct USB/HID descriptors returned. Standard OS pointer stream is active for Click Lab testing.`
        );
      }
    } finally {
      setIsScanning(false);
    }
  }, []);

  useEffect(() => {
    if (settings.autoScanOnLaunch) {
      performHardwareScan();
    }
  }, []);

  const handleAuthorizeWebHid = async () => {
    const auth = await requestWebHidMouseAuthorization(false);
    setDevices(auth.scanResult.devices);
    setConnectionState(auth.scanResult.connectionState);
    setTargetDevice(auth.scanResult.targetDevice);
    setLastScanTimestamp(auth.scanResult.scanTimestamp);
    setScanNotes(auth.scanResult.scanNotes);
    setStatusBannerMessage(auth.message);
  };

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const handleUpdateProfiles = (nextProfiles: MouseProfile[], nextActiveId?: string) => {
    setProfiles(nextProfiles);
    saveProfiles(nextProfiles);
    if (nextActiveId) {
      setActiveProfileId(nextActiveId);
      saveActiveProfileId(nextActiveId);
    }
  };

  const handleSelectActiveProfile = (id: string) => {
    setActiveProfileId(id);
    saveActiveProfileId(id);
  };

  const handleSaveRgbToActiveProfile = (nextRgb: RgbConfiguration) => {
    const updated = profiles.map((p) =>
      p.id === activeProfile.id
        ? { ...p, rgb: { ...nextRgb }, updatedAt: new Date().toISOString() }
        : p
    );
    setProfiles(updated);
    saveProfiles(updated);
  };

  const handleUpdateSettings = (nextSettings: AppSettings) => {
    setSettings(nextSettings);
    saveSettings(nextSettings);
  };

  const handleFactoryResetAll = () => {
    const resetState = resetAllStorageToDefaults();
    setProfiles(resetState.profiles);
    setActiveProfileId(resetState.activeProfileId);
    setSettings(resetState.settings);
    setClickLabMetrics(INITIAL_CLICK_LAB_METRICS);
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-100 dark:bg-[#0D0F14] text-neutral-900 dark:text-neutral-100 transition-colors">
      {/* Top Bar Contract: 3 Zones separated by gap-8 */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 bg-white dark:bg-[#11141C] border-b border-neutral-200 dark:border-[#232834]">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#dashboard"
          onClick={(e) => {
            e.preventDefault();
            setActiveModule('dashboard');
          }}
          className="text-base font-bold tracking-tight text-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0"
        >
          MOUSEFX
        </a>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary Top Navigation"
          className="hidden md:flex items-center gap-6 text-xs font-medium text-neutral-600 dark:text-neutral-400"
        >
          <button
            type="button"
            onClick={() => setActiveModule('dashboard')}
            className={`hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModule === 'dashboard'
                ? 'text-neutral-900 dark:text-neutral-100 underline underline-offset-4'
                : ''
            }`}
          >
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('click-lab')}
            className={`hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModule === 'click-lab'
                ? 'text-neutral-900 dark:text-neutral-100 underline underline-offset-4'
                : ''
            }`}
          >
            Click Lab
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('rgb-studio')}
            className={`hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModule === 'rgb-studio'
                ? 'text-neutral-900 dark:text-neutral-100 underline underline-offset-4'
                : ''
            }`}
          >
            RGB Studio
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('profiles')}
            className={`hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModule === 'profiles'
                ? 'text-neutral-900 dark:text-neutral-100 underline underline-offset-4'
                : ''
            }`}
          >
            Profiles
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('diagnostics')}
            className={`hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModule === 'diagnostics'
                ? 'text-neutral-900 dark:text-neutral-100 underline underline-offset-4'
                : ''
            }`}
          >
            Diagnostics
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={performHardwareScan}
            disabled={isScanning}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'Scanning...' : 'Scan Hardware'}</span>
          </button>
        </div>
      </header>

      {/* Desktop Utility Body: Compact Sidebar + Main Module Viewport */}
      <div className="flex-1 flex flex-col md:flex-row">
        {/* Compact Sidebar (236px on Desktop) */}
        <aside className="w-full md:w-[236px] shrink-0 bg-white dark:bg-[#11141C] border-b md:border-b-0 md:border-r border-neutral-200 dark:border-[#232834] flex flex-col justify-between p-3">
          <div className="space-y-1">
            <div className="px-3 py-2 text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
              Utility Modules
            </div>

            <nav aria-label="Module Sidebar Navigation" className="space-y-1">
              {MODULES.map((mod) => {
                const Icon = mod.icon;
                const isSelected = activeModule === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setActiveModule(mod.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 font-semibold'
                        : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-[#181C26] hover:text-neutral-900 dark:hover:text-neutral-200'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{mod.label}</span>
                    </span>
                    {mod.id === 'rgb-studio' && (
                      <span className="text-[10px] font-mono text-neutral-400">SIM</span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Sidebar Hardware Target Summary Footer */}
          <div className="hidden md:block mt-6 pt-4 border-t border-neutral-200 dark:border-[#232834] px-3 py-2 text-xs space-y-2">
            <div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Target Specification
              </div>
              <div className="font-semibold text-neutral-900 dark:text-neutral-100 mt-0.5">
                ANT Esports GM333
              </div>
              <div className="font-mono tabular-nums text-[11px] text-neutral-500 dark:text-neutral-400">
                VID {TARGET_VID_HEX} · PID {TARGET_PID_HEX}
              </div>
            </div>

            <div className="pt-2 border-t border-neutral-100 dark:border-[#1E232E]">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Active Profile
              </div>
              <div className="font-medium text-neutral-800 dark:text-neutral-200 truncate mt-0.5">
                {activeProfile.name}
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 p-5 lg:p-7 max-w-[1260px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <DashboardModule
              connectionState={connectionState}
              devices={devices}
              targetDevice={targetDevice}
              osPointerObserved={osPointerObserved}
              lastScanTimestamp={lastScanTimestamp}
              isScanning={isScanning}
              activeProfile={activeProfile}
              clickLabMetrics={clickLabMetrics}
              webHidSupported={webHidSupported}
              electronIpcAvailable={electronIpcAvailable}
              statusBannerMessage={statusBannerMessage}
              onScanHardware={performHardwareScan}
              onAuthorizeWebHid={handleAuthorizeWebHid}
              onNavigate={setActiveModule}
            />
          )}

          {activeModule === 'click-lab' && (
            <ClickLabModule
              metrics={clickLabMetrics}
              faultThresholdMs={settings.doubleClickFaultThresholdMs}
              onUpdateMetrics={setClickLabMetrics}
              onResetMetrics={() => setClickLabMetrics(INITIAL_CLICK_LAB_METRICS)}
              onPointerActivityObserved={() => setOsPointerObserved(true)}
            />
          )}

          {activeModule === 'diagnostics' && (
            <DiagnosticsModule
              connectionState={connectionState}
              devices={devices}
              osPointerObserved={osPointerObserved}
              lastScanTimestamp={lastScanTimestamp}
              clickLabTelemetry={clickLabMetrics}
              scanNotes={scanNotes}
              isScanning={isScanning}
              onRescanHardware={performHardwareScan}
              onAuthorizeWebHid={handleAuthorizeWebHid}
              webHidSupported={webHidSupported}
            />
          )}

          {activeModule === 'rgb-studio' && (
            <RgbStudioModule
              activeProfile={activeProfile}
              targetDevice={targetDevice}
              onSaveRgbToProfile={handleSaveRgbToActiveProfile}
            />
          )}

          {activeModule === 'profiles' && (
            <ProfilesModule
              profiles={profiles}
              activeProfileId={activeProfile.id}
              targetDevice={targetDevice}
              confirmDeletion={settings.confirmProfileDeletion}
              onSelectActiveProfile={handleSelectActiveProfile}
              onUpdateProfiles={handleUpdateProfiles}
            />
          )}

          {activeModule === 'compatibility' && (
            <CompatibilityModule
              devices={devices}
              targetDevice={targetDevice}
            />
          )}

          {activeModule === 'settings' && (
            <SettingsModule
              settings={settings}
              profiles={profiles}
              onUpdateSettings={handleUpdateSettings}
              onFactoryResetAll={handleFactoryResetAll}
            />
          )}
        </main>
      </div>
    </div>
  );
}
