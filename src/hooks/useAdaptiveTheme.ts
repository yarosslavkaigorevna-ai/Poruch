import { useCallback, useEffect, useState } from 'react';
import { WALLPAPER_PRESETS } from '../constants';
import {
  applyPaletteToDocument,
  buildAdaptivePalette,
  compressImageFile,
  extractColorsFromImage,
} from '../lib/themeEngine';
import type { MemberId } from '../types';

export interface UserThemeConfig {
  presetId: string;
  customImageUrl: string | null;
  bgHex: string;
  accentHex: string;
  suggestedMode: 'light' | 'dark';
  modeOverride: 'auto' | 'light' | 'dark';
  dimPercent: number;
  blurPx: number;
  autoNightEnabled?: boolean;
  nightStartHour?: number;
}

const THEME_KEY_PREFIX = 'poruch_theme_';

function defaultThemeFor(memberId: MemberId): UserThemeConfig {
  const preset = memberId === 'a' ? WALLPAPER_PRESETS[0] : WALLPAPER_PRESETS[1];
  return {
    presetId: preset.id,
    customImageUrl: null,
    bgHex: preset.bgHex,
    accentHex: preset.accentHex,
    suggestedMode: preset.preferredMode,
    modeOverride: 'auto',
    dimPercent: preset.preferredMode === 'dark' ? 42 : 34,
    blurPx: 14,
    autoNightEnabled: true,
    nightStartHour: 20,
  };
}

function readTheme(memberId: MemberId): UserThemeConfig {
  try {
    const raw = localStorage.getItem(THEME_KEY_PREFIX + memberId);
    if (raw) return { ...defaultThemeFor(memberId), ...(JSON.parse(raw) as Partial<UserThemeConfig>) };
  } catch {
    // ignore
  }
  return defaultThemeFor(memberId);
}

function writeTheme(memberId: MemberId, config: UserThemeConfig) {
  try {
    localStorage.setItem(THEME_KEY_PREFIX + memberId, JSON.stringify(config));
  } catch {
    // Fallback without custom image if quota exceeded
    try {
      localStorage.setItem(THEME_KEY_PREFIX + memberId, JSON.stringify({ ...config, customImageUrl: null }));
    } catch {
      // ignore
    }
  }
}

export function useAdaptiveTheme(memberId: MemberId) {
  const [config, setConfig] = useState<UserThemeConfig>(() => readTheme(memberId));
  const [extracting, setExtracting] = useState(false);
  const [nightPreview, setNightPreview] = useState(false);
  const [nowHour, setNowHour] = useState(() => new Date().getHours());

  useEffect(() => {
    setConfig(readTheme(memberId));
  }, [memberId]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowHour(new Date().getHours());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const autoNightEnabled = config.autoNightEnabled !== false;
  const nightStartHour = config.nightStartHour ?? 20;
  const isNightTime = nowHour >= nightStartHour || nowHour < 7;
  const isStarryNight = nightPreview || (autoNightEnabled && isNightTime);

  const effectiveMode: 'light' | 'dark' = isStarryNight
    ? 'dark'
    : config.modeOverride === 'auto'
    ? config.suggestedMode
    : config.modeOverride;

  useEffect(() => {
    const bgHex = isStarryNight ? '#0d1326' : config.bgHex;
    const accentHex = isStarryNight ? '#b5c3ff' : config.accentHex;
    const dim = isStarryNight ? Math.max(config.dimPercent, 62) : config.dimPercent;
    const palette = buildAdaptivePalette(bgHex, accentHex, effectiveMode, dim);
    applyPaletteToDocument(palette, config.blurPx);
    if (isStarryNight) {
      document.documentElement.classList.add('starry-night');
    } else {
      document.documentElement.classList.remove('starry-night');
    }
  }, [config.bgHex, config.accentHex, effectiveMode, config.dimPercent, config.blurPx, isStarryNight]);

  const updateAndSave = useCallback(
    (updater: (prev: UserThemeConfig) => UserThemeConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        writeTheme(memberId, next);
        return next;
      });
    },
    [memberId]
  );

  const selectPreset = useCallback(
    async (presetId: string) => {
      const preset = WALLPAPER_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      updateAndSave((prev) => ({
        ...prev,
        presetId: preset.id,
        customImageUrl: null,
        bgHex: preset.bgHex,
        accentHex: preset.accentHex,
        suggestedMode: preset.preferredMode,
        dimPercent: preset.preferredMode === 'dark' ? 40 : 32,
      }));
      if (preset.kind === 'image' && preset.src) {
        const colors = await extractColorsFromImage(preset.src);
        updateAndSave((prev) =>
          prev.presetId === preset.id && !prev.customImageUrl
            ? { ...prev, bgHex: colors.bgHex, accentHex: colors.accentHex, suggestedMode: preset.preferredMode }
            : prev
        );
      }
    },
    [updateAndSave]
  );

  const uploadGalleryWallpaper = useCallback(
    async (file: File) => {
      setExtracting(true);
      try {
        const dataUrl = await compressImageFile(file, 1280, 0.78);
        const colors = await extractColorsFromImage(dataUrl);
        updateAndSave((prev) => ({
          ...prev,
          presetId: 'custom',
          customImageUrl: dataUrl,
          bgHex: colors.bgHex,
          accentHex: colors.accentHex,
          suggestedMode: colors.suggestedMode,
          modeOverride: 'auto',
          dimPercent: colors.suggestedMode === 'dark' ? 46 : 44,
        }));
      } finally {
        setExtracting(false);
      }
    },
    [updateAndSave]
  );

  const setModeOverride = useCallback(
    (modeOverride: 'auto' | 'light' | 'dark') => {
      updateAndSave((prev) => ({ ...prev, modeOverride }));
    },
    [updateAndSave]
  );

  const setDimPercent = useCallback(
    (dimPercent: number) => {
      updateAndSave((prev) => ({ ...prev, dimPercent }));
    },
    [updateAndSave]
  );

  const setBlurPx = useCallback(
    (blurPx: number) => {
      updateAndSave((prev) => ({ ...prev, blurPx }));
    },
    [updateAndSave]
  );

  const setCustomAccent = useCallback(
    (accentHex: string) => {
      updateAndSave((prev) => ({ ...prev, accentHex }));
    },
    [updateAndSave]
  );

  const setAutoNightEnabled = useCallback(
    (autoNightEnabled: boolean) => {
      updateAndSave((prev) => ({ ...prev, autoNightEnabled }));
    },
    [updateAndSave]
  );

  const setNightStartHour = useCallback(
    (nightStartHour: number) => {
      const clamped = Math.max(17, Math.min(23, Math.round(nightStartHour)));
      updateAndSave((prev) => ({ ...prev, nightStartHour: clamped }));
    },
    [updateAndSave]
  );

  const activePreset = WALLPAPER_PRESETS.find((p) => p.id === config.presetId) || WALLPAPER_PRESETS[0];

  return {
    config,
    effectiveMode,
    activePreset,
    extracting,
    isStarryNight,
    autoNightEnabled,
    nightStartHour,
    nightPreview,
    setNightPreview,
    setAutoNightEnabled,
    setNightStartHour,
    selectPreset,
    uploadGalleryWallpaper,
    setModeOverride,
    setDimPercent,
    setBlurPx,
    setCustomAccent,
  };
}
