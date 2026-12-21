import { useEffect, useState } from 'react';

export type FontPresetKey = 'modern' | 'rounded' | 'editorial' | 'clean' | 'mono';
export type FontScaleKey = 'compact' | 'normal' | 'large';

export interface FontPresetMeta {
  key: FontPresetKey;
  label: string;
  sample: string;
  description: string;
  displayFont: string;
  bodyFont: string;
}

export const FONT_PRESETS: FontPresetMeta[] = [
  {
    key: 'modern',
    label: 'Сучасний',
    sample: 'Абвг · Poruch',
    description: 'Manrope + Onest',
    displayFont: "'Manrope', system-ui, sans-serif",
    bodyFont: "'Onest', system-ui, sans-serif",
  },
  {
    key: 'rounded',
    label: 'Мʼякий',
    sample: 'Абвг · Poruch',
    description: 'Comfortaa + Nunito',
    displayFont: "'Comfortaa', system-ui, sans-serif",
    bodyFont: "'Nunito', system-ui, sans-serif",
  },
  {
    key: 'editorial',
    label: 'Книжковий',
    sample: 'Абвг · Poruch',
    description: 'Playfair + Lora',
    displayFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Lora', Georgia, serif",
  },
  {
    key: 'clean',
    label: 'Геометричний',
    sample: 'Абвг · Poruch',
    description: 'Rubik',
    displayFont: "'Rubik', system-ui, sans-serif",
    bodyFont: "'Rubik', system-ui, sans-serif",
  },
  {
    key: 'mono',
    label: 'Друкарський',
    sample: 'Абвг · Poruch',
    description: 'IBM Plex Mono',
    displayFont: "'IBM Plex Mono', ui-monospace, monospace",
    bodyFont: "'IBM Plex Mono', ui-monospace, monospace",
  },
];

export const FONT_SCALES: Array<{ key: FontScaleKey; label: string; px: string }> = [
  { key: 'compact', label: 'Малий', px: '14.5px' },
  { key: 'normal', label: 'Звичайний', px: '16px' },
  { key: 'large', label: 'Великий', px: '17.5px' },
];

export interface UiPrefs {
  fontPreset: FontPresetKey;
  fontScale: FontScaleKey;
  reduceMotion: boolean;
}

const UI_PREFS_KEY = 'poruch_ui_prefs_v1';

const DEFAULT_PREFS: UiPrefs = {
  fontPreset: 'modern',
  fontScale: 'normal',
  reduceMotion: false,
};

function readInitialUiPrefs(): UiPrefs {
  try {
    const raw = localStorage.getItem(UI_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UiPrefs>;
    const validFont = FONT_PRESETS.some((f) => f.key === parsed.fontPreset)
      ? (parsed.fontPreset as FontPresetKey)
      : 'modern';
    const validScale = FONT_SCALES.some((s) => s.key === parsed.fontScale)
      ? (parsed.fontScale as FontScaleKey)
      : 'normal';
    return {
      fontPreset: validFont,
      fontScale: validScale,
      reduceMotion: Boolean(parsed.reduceMotion),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function applyUiPrefsToDom(prefs: UiPrefs) {
  const root = document.documentElement;
  root.setAttribute('data-font', prefs.fontPreset);
  root.setAttribute('data-font-scale', prefs.fontScale);
  if (prefs.reduceMotion) {
    root.setAttribute('data-reduce-motion', 'true');
  } else {
    root.removeAttribute('data-reduce-motion');
  }
}

export function useUiPrefs() {
  const [prefs, setPrefs] = useState<UiPrefs>(readInitialUiPrefs);

  useEffect(() => {
    applyUiPrefsToDom(prefs);
    try {
      localStorage.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  return {
    prefs,
    setFontPreset: (fontPreset: FontPresetKey) => setPrefs((p) => ({ ...p, fontPreset })),
    setFontScale: (fontScale: FontScaleKey) => setPrefs((p) => ({ ...p, fontScale })),
    setReduceMotion: (reduceMotion: boolean) => setPrefs((p) => ({ ...p, reduceMotion })),
    resetPrefs: () => setPrefs(DEFAULT_PREFS),
  };
}
