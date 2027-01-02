import React, { useState } from 'react';
import {
  Activity,
  Cpu,
  FileSearch,
  Gauge,
  Layers,
  LayoutDashboard,
  Menu,
  MousePointerClick,
  Palette,
  RefreshCw,
  Settings,
  X,
} from 'lucide-react';
import type { ModuleId } from './types/mousefx';
import { APP_NAME, APP_VERSION, TARGET_PID_HEX, TARGET_VID_HEX } from './services/device/DeviceProtocol';
import { getStrings } from './utils/i18n';
import { useToast } from './hooks/useToast';
import { useMouseFxStore } from './hooks/useMouseFxStore';
import { ConnectionBadge } from './components/ui/ConnectionBadge';
import { ToastContainer } from './components/ui/ToastContainer';
import { OverviewPage } from './pages/OverviewPage';
import { RgbStudioPage } from './pages/RgbStudioPage';
import { ButtonStudioPage } from './pages/ButtonStudioPage';
import { DpiPerformancePage } from './pages/DpiPerformancePage';
import { ClickLabPage } from './pages/ClickLabPage';
import { DeviceManagerPage } from './pages/DeviceManagerPage';
import { ProfilesPage } from './pages/ProfilesPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { SettingsPage } from './pages/SettingsPage';

interface NavItem {
  id: ModuleId;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

export default function App() {
  const { toasts, pushToast, dismissToast } = useToast();
  const store = useMouseFxStore(pushToast);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const strings = getStrings(store.settings.language);

  const navItems: NavItem[] = [
    { id: 'overview', label: strings.nav.overview, subtitle: 'Device summary & quick status', icon: LayoutDashboard },
    { id: 'rgb-studio', label: strings.nav.rgbStudio, subtitle: 'Lighting effects & visual preview', icon: Palette },
    { id: 'button-studio', label: strings.nav.buttonStudio, subtitle: '8-button GM333 mapping blueprint', icon: MousePointerClick },
    { id: 'dpi-performance', label: strings.nav.dpiPerformance, subtitle: '6 DPI stages & polling info', icon: Gauge },
    { id: 'click-lab', label: strings.nav.clickLab, subtitle: 'Switch, scroll & debounce testing', icon: Activity },
    { id: 'device-manager', label: strings.nav.deviceManager, subtitle: 'USB/HID discovery & compatibility', icon: Cpu },
    { id: 'profiles', label: strings.nav.profiles, subtitle: 'Local profile presets & backups', icon: Layers },
    { id: 'diagnostics', label: strings.nav.diagnostics, subtitle: 'System telemetry, logs & reports', icon: FileSearch },
    { id: 'settings', label: strings.nav.settings, subtitle: 'App behavior, appearance & data', icon: Settings },
  ];

  const currentNav = navItems.find((n) => n.id === store.activeModule) || navItems[0];

  const navigate = (id: ModuleId) => {
    store.setActiveModule(id);
    setMobileNavOpen(false);
  };

  const renderSidebarContent = () => (
    <>
      {/* Brand Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-white/[0.06] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#161922] border border-white/10 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
              <rect x="6" y="3" width="12" height="18" rx="6" fill="none" stroke="#f4f4f5" strokeWidth="1.8" />
              <line x1="12" y1="6.5" x2="12" y2="10.5" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="text-[13.5px] font-semibold tracking-tight text-zinc-100">
              {APP_NAME}
            </div>
            <div className="text-[10.5px] text-zinc-500">v{APP_VERSION}</div>
          </div>
        </div>

        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1 text-zinc-400 hover:text-zinc-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = store.activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12.5px] transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--accent-soft)] text-zinc-100 font-medium border border-[var(--accent-border)]'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? 'text-[var(--accent-text)]' : 'text-zinc-500'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Always-visible connected mouse status */}
      <div className="p-3 border-t border-white/[0.06] shrink-0">
        <button
          type="button"
          onClick={() => navigate('device-manager')}
          className="w-full p-3 rounded-xl bg-[#13151b] border border-white/[0.06] hover:border-white/15 transition-colors text-left space-y-2 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-200 truncate">
              ANT Esports GM333
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <ConnectionBadge state={store.connectionState} compact />
            <span className="text-[10.5px] font-mono text-zinc-500">
              {TARGET_VID_HEX}:{TARGET_PID_HEX}
            </span>
          </div>
        </button>
      </div>
    </>
  );

  return (
    <div className="h-screen w-screen flex bg-[#090a0d] text-zinc-100 overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[232px] shrink-0 flex-col bg-[#0d0e12] border-r border-white/[0.06]">
        {renderSidebarContent()}
      </aside>

      {/* Responsive Narrow Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-[250px] max-w-[80vw] flex flex-col bg-[#0d0e12] border-r border-white/10 h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Compact Glass Header */}
        <header className="h-14 mfx-glass-bar px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-[14.5px] font-semibold text-zinc-100 truncate leading-tight">
                {currentNav.label}
              </h1>
              <p className="text-[11px] text-zinc-500 truncate leading-tight">
                {currentNav.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:block">
              <ConnectionBadge state={store.connectionState} />
            </div>
            <button
              type="button"
              onClick={() => store.scanDevices(false)}
              disabled={store.isScanning}
              className="mfx-btn mfx-btn-secondary py-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${store.isScanning ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">
                {store.isScanning ? strings.actions.scanning : strings.actions.scan}
              </span>
            </button>
          </div>
        </header>

        {/* Scrollable Active Module View */}
        <main className="flex-1 overflow-y-auto px-4 py-5 lg:px-6 lg:py-6">
          <div className="max-w-[1280px] mx-auto w-full">
            {store.activeModule === 'overview' && (
                  <OverviewPage
                    connectionState={store.connectionState}
                    devices={store.devices}
                    targetDevice={store.targetDevice}
                    profiles={store.profiles}
                    activeProfile={store.activeProfile}
                    isScanning={store.isScanning}
                    lastScanTimestamp={store.lastScanTimestamp}
                    eventLogs={store.eventLogs}
                    onScanDevices={() => store.scanDevices(false)}
                    onSelectProfile={store.selectActiveProfile}
                    onNavigate={navigate}
                  />
                )}

                {store.activeModule === 'rgb-studio' && (
                  <RgbStudioPage
                    activeProfile={store.activeProfile}
                    targetDevice={store.targetDevice}
                    probeResult={store.probeResult}
                    isProbing={store.isProbing}
                    isApplyingLiveRgb={store.isApplyingLiveRgb}
                    rgbPresets={store.rgbPresets}
                    customColors={store.customColors}
                    reducedMotion={store.settings.reducedMotion}
                    onProbeHardware={() => store.probeHardware(false)}
                    onApplyLiveRgb={store.applyLiveRgb}
                    onSaveRgbToProfile={store.updateActiveProfileRgb}
                    onUpdatePresets={store.updateRgbPresets}
                    onUpdateCustomColors={store.updateCustomColors}
                    onToast={pushToast}
                  />
                )}

                {store.activeModule === 'button-studio' && (
                  <ButtonStudioPage
                    activeProfile={store.activeProfile}
                    buttonPresets={store.buttonPresets}
                    onSaveButtonsToProfile={store.updateActiveProfileButtons}
                    onUpdateButtonPresets={store.updateButtonPresets}
                    onToast={pushToast}
                  />
                )}

                {store.activeModule === 'dpi-performance' && (
                  <DpiPerformancePage
                    activeProfile={store.activeProfile}
                    clickLabMetrics={store.clickLabMetrics}
                    onSaveDpiToProfile={store.updateActiveProfileDpi}
                    onToast={pushToast}
                  />
                )}

                {store.activeModule === 'click-lab' && (
                  <ClickLabPage
                    metrics={store.clickLabMetrics}
                    faultThresholdMs={store.settings.doubleClickFaultThresholdMs}
                    onUpdateMetrics={store.setClickLabMetrics}
                    onPointerObserved={() => store.setOsPointerObserved(true)}
                    onToast={pushToast}
                  />
                )}

                {store.activeModule === 'device-manager' && (
                  <DeviceManagerPage
                    connectionState={store.connectionState}
                    devices={store.devices}
                    targetDevice={store.targetDevice}
                    hidStatus={store.hidStatus}
                    probeResult={store.probeResult}
                    configDump={store.configDump}
                    isProbing={store.isProbing}
                    isDumpingConfig={store.isDumpingConfig}
                    lastScanTimestamp={store.lastScanTimestamp}
                    scanNotes={store.scanNotes}
                    isScanning={store.isScanning}
                    onScanDevices={() => store.scanDevices(false)}
                    onProbeHardware={() => store.probeHardware(false)}
                    onReadConfigBackup={store.readConfigBackup}
                    onAuthorizeWebHid={store.authorizeWebHid}
                    onToast={pushToast}
                  />
                )}

                {store.activeModule === 'profiles' && (
                  <ProfilesPage
                    profiles={store.profiles}
                    activeProfileId={store.activeProfileId}
                    targetDevice={store.targetDevice}
                    confirmDeletion={store.settings.confirmProfileDeletion}
                    onSelectActiveProfile={store.selectActiveProfile}
                    onUpdateProfiles={store.updateProfiles}
                    onToast={pushToast}
                  />
                )}

                {store.activeModule === 'diagnostics' && (
                  <DiagnosticsPage
                    connectionState={store.connectionState}
                    devices={store.devices}
                    targetDevice={store.targetDevice}
                    hidStatus={store.hidStatus}
                    probeResult={store.probeResult}
                    configDump={store.configDump}
                    osPointerObserved={store.osPointerObserved}
                    lastScanTimestamp={store.lastScanTimestamp}
                    clickLabTelemetry={store.clickLabMetrics}
                    scanNotes={store.scanNotes}
                    profiles={store.profiles}
                    activeProfileId={store.activeProfileId}
                    settings={store.settings}
                    storagePath={store.storagePath}
                    eventLogs={store.eventLogs}
                    isScanning={store.isScanning}
                    onScanDevices={() => store.scanDevices(false)}
                    onToast={pushToast}
                  />
                )}

                {store.activeModule === 'settings' && (
                  <SettingsPage
                    settings={store.settings}
                    profiles={store.profiles}
                    storagePath={store.storagePath}
                    onUpdateSettings={store.updateSettings}
                    onFactoryReset={store.factoryReset}
                    onToast={pushToast}
                  />
                )}
          </div>
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
