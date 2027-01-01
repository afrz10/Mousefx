import type { LanguageCode } from '../types/mousefx';

export interface TranslationDictionary {
  appName: string;
  tagline: string;
  nav: {
    overview: string;
    rgbStudio: string;
    buttonStudio: string;
    dpiPerformance: string;
    clickLab: string;
    deviceManager: string;
    profiles: string;
    diagnostics: string;
    settings: string;
  };
  connection: {
    connected: string;
    disconnected: string;
    unsupported: string;
    unavailable: string;
    communication_error: string;
  };
  actions: {
    scan: string;
    scanning: string;
    cancel: string;
    confirm: string;
    save: string;
    reset: string;
    exportTxt: string;
    exportJson: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    appName: 'MOUSEFX',
    tagline: 'GM333 Control Suite',
    nav: {
      overview: 'Overview',
      rgbStudio: 'RGB Studio',
      buttonStudio: 'Button Studio',
      dpiPerformance: 'DPI & Performance',
      clickLab: 'Click Lab',
      deviceManager: 'Device Manager',
      profiles: 'Profiles',
      diagnostics: 'Diagnostics',
      settings: 'Settings',
    },
    connection: {
      connected: 'Connected',
      disconnected: 'Disconnected',
      unsupported: 'Unsupported device',
      unavailable: 'Device unavailable',
      communication_error: 'Communication error',
    },
    actions: {
      scan: 'Scan Devices',
      scanning: 'Scanning...',
      cancel: 'Cancel',
      confirm: 'Confirm',
      save: 'Save',
      reset: 'Reset',
      exportTxt: 'Export TXT',
      exportJson: 'Export JSON',
    },
  },
};

export const AVAILABLE_LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: 'en', label: 'English (US)' },
];

export function getStrings(lang: LanguageCode = 'en'): TranslationDictionary {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
