import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  BookOpen,
  Check,
  Download,
  Globe,
  LogOut,
  Moon,
  MoonStar,
  Palette,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Type,
  User,
  X,
} from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../lib/i18n';
import { FONT_PRESETS, FONT_SCALES, type FontPresetKey, type FontScaleKey, type UiPrefs } from '../lib/uiPrefs';
import type { AppLanguage } from '../types';

interface SettingsMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: AppLanguage;
  onSetLang: (lang: AppLanguage) => void;
  uiPrefs: UiPrefs;
  onSetFontPreset: (key: FontPresetKey) => void;
  onSetFontScale: (key: FontScaleKey) => void;
  onSetReduceMotion: (val: boolean) => void;
  onResetUiPrefs: () => void;
  notifEnabled: boolean;
  onToggleNotifications: () => void;
  autoSleepEnabled: boolean;
  onSetAutoSleepEnabled: (val: boolean) => void;
  autoNightEnabled: boolean;
  nightStartHour: number;
  isStarryNight: boolean;
  onSetAutoNightEnabled: (val: boolean) => void;
  onSetNightStartHour: (hour: number) => void;
  onToggleNightPreview: () => void;
  onOpenTheme: () => void;
  onOpenProfile: () => void;
  onOpenInstall: () => void;
  onOpenTour: () => void;
  userEmail?: string | null;
  onLogout?: () => void;
}

export const SettingsMenuDrawer: React.FC<SettingsMenuDrawerProps> = ({
  open,
  onClose,
  lang,
  onSetLang,
  uiPrefs,
  onSetFontPreset,
  onSetFontScale,
  onSetReduceMotion,
  onResetUiPrefs,
  notifEnabled,
  onToggleNotifications,
  autoSleepEnabled,
  onSetAutoSleepEnabled,
  autoNightEnabled,
  nightStartHour,
  isStarryNight,
  onSetAutoNightEnabled,
  onSetNightStartHour,
  onToggleNightPreview,
  onOpenTheme,
  onOpenProfile,
  onOpenInstall,
  onOpenTour,
  userEmail,
  onLogout,
}) => {
  const [clearingCache, setClearingCache] = useState(false);

  if (!open) return null;

  const handleHardRefresh = async () => {
    setClearingCache(true);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } finally {
      window.location.reload();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:justify-end bg-black/45 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        className="surface-strong relative z-10 flex max-h-[90vh] sm:h-full sm:max-h-screen w-full sm:max-w-[420px] flex-col rounded-t-3xl sm:rounded-none sm:rounded-l-3xl overflow-hidden"
        style={{ borderLeft: '1px solid var(--app-border)' }}
        role="dialog"
        aria-modal="true"
        aria-label="Налаштування інтерфейсу"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-5 pb-4 pt-4"
          style={{
            paddingTop: 'max(1rem, env(safe-area-inset-top, 16px))',
            borderBottom: '1px solid var(--app-border)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4" style={{ color: 'var(--app-accent)' }} />
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight leading-tight">
                Налаштування
              </h2>
              <p className="text-[11px] text-[var(--app-ink-muted)]">
                Мова, шрифт і базові параметри
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити налаштування"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="soft-scroll flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* Language */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--app-ink-muted)] uppercase tracking-wider">
              <Globe className="h-3.5 w-3.5" />
              Мова інтерфейсу
            </div>
            <div className="grid grid-cols-2 gap-2">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onSetLang(opt.code)}
                    className="flex min-h-[42px] items-center justify-between gap-2 rounded-xl px-3 text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                      color: active ? 'var(--app-accent)' : 'var(--app-ink)',
                      border: active ? '1px solid var(--app-accent)' : '1px solid transparent',
                    }}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span>{opt.flag}</span>
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Font family */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--app-ink-muted)] uppercase tracking-wider">
                <Type className="h-3.5 w-3.5" />
                Шрифт інтерфейсу
              </div>
              <button
                type="button"
                onClick={onResetUiPrefs}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Стандарт
              </button>
            </div>
            <div className="space-y-2">
              {FONT_PRESETS.map((preset) => {
                const active = uiPrefs.fontPreset === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => onSetFontPreset(preset.key)}
                    className="w-full flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                      border: active ? '1px solid var(--app-accent)' : '1px solid transparent',
                    }}
                  >
                    <div className="min-w-0">
                      <div
                        className="text-sm font-bold leading-snug"
                        style={{ fontFamily: preset.displayFont, color: 'var(--app-ink)' }}
                      >
                        {preset.label}
                      </div>
                      <div
                        className="text-[11px] text-[var(--app-ink-muted)] truncate"
                        style={{ fontFamily: preset.bodyFont }}
                      >
                        {preset.sample} · {preset.description}
                      </div>
                    </div>
                    {active && (
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                        style={{ backgroundColor: 'var(--app-accent)', color: 'var(--app-accent-ink)' }}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Font scale */}
          <section className="space-y-2.5">
            <div className="text-xs font-semibold text-[var(--app-ink-muted)] uppercase tracking-wider">
              Розмір тексту
            </div>
            <div className="grid grid-cols-3 gap-2">
              {FONT_SCALES.map((s) => {
                const active = uiPrefs.fontScale === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => onSetFontScale(s.key)}
                    className="min-h-[42px] rounded-xl px-2 text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--app-accent)' : 'var(--app-surface-muted)',
                      color: active ? 'var(--app-accent-ink)' : 'var(--app-ink)',
                    }}
                  >
                    <span style={{ fontSize: s.key === 'compact' ? '11px' : s.key === 'large' ? '13.5px' : '12px' }}>
                      {s.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Basic preferences toggles */}
          <section className="space-y-2.5">
            <div className="text-xs font-semibold text-[var(--app-ink-muted)] uppercase tracking-wider">
              Базові налаштування
            </div>

            <div className="space-y-2">
              {/* Notifications */}
              <button
                type="button"
                onClick={onToggleNotifications}
                className="w-full flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left cursor-pointer"
                style={{ backgroundColor: 'var(--app-surface-muted)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {notifEnabled ? (
                    <Bell className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent)' }} />
                  ) : (
                    <BellOff className="h-4 w-4 shrink-0 text-[var(--app-ink-muted)]" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">Сповіщення зі значком ♥</div>
                    <div className="text-[11px] text-[var(--app-ink-muted)]">
                      Нові повідомлення, турбота й статуси
                    </div>
                  </div>
                </div>
                <span
                  className="text-[11px] font-semibold px-2 py-1 rounded-lg shrink-0"
                  style={{
                    backgroundColor: notifEnabled ? 'var(--app-accent)' : 'var(--app-surface-strong)',
                    color: notifEnabled ? 'var(--app-accent-ink)' : 'var(--app-ink-muted)',
                  }}
                >
                  {notifEnabled ? 'Увімк.' : 'Вимк.'}
                </span>
              </button>

              {/* Starry night */}
              <div
                className="rounded-2xl px-3.5 py-3 space-y-2.5"
                style={{ backgroundColor: 'var(--app-surface-muted)' }}
              >
                <button
                  type="button"
                  onClick={() => onSetAutoNightEnabled(!autoNightEnabled)}
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MoonStar
                      className="h-4 w-4 shrink-0"
                      style={{ color: autoNightEnabled || isStarryNight ? 'var(--app-accent)' : 'var(--app-ink-muted)' }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">Зоряна ніч</div>
                      <div className="text-[11px] text-[var(--app-ink-muted)]">
                        Автоматично темніє ввечері о {nightStartHour}:00
                      </div>
                    </div>
                  </div>
                  <span
                    className="text-[11px] font-semibold px-2 py-1 rounded-lg shrink-0"
                    style={{
                      backgroundColor: autoNightEnabled ? 'var(--app-accent)' : 'var(--app-surface-strong)',
                      color: autoNightEnabled ? 'var(--app-accent-ink)' : 'var(--app-ink-muted)',
                    }}
                  >
                    {autoNightEnabled ? 'Авто' : 'Вимк.'}
                  </span>
                </button>
                <div className="flex items-center justify-between gap-2 pt-1" style={{ borderTop: '1px solid var(--app-border)' }}>
                  <select
                    value={nightStartHour}
                    onChange={(e) => onSetNightStartHour(Number(e.target.value))}
                    className="min-h-[32px] rounded-lg px-2 text-[11px] font-mono-num outline-none cursor-pointer"
                    style={{ backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
                    aria-label="Година старту нічного режиму"
                  >
                    {[18, 19, 20, 21, 22, 23].map((h) => (
                      <option key={h} value={h}>
                        Старт о {h}:00
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={onToggleNightPreview}
                    className="min-h-[32px] rounded-lg px-2.5 text-[11px] font-medium cursor-pointer"
                    style={{
                      backgroundColor: isStarryNight ? 'var(--app-accent-soft)' : 'var(--app-surface-strong)',
                      color: isStarryNight ? 'var(--app-accent)' : 'var(--app-ink)',
                      border: '1px solid var(--app-border)',
                    }}
                  >
                    {isStarryNight ? 'Вимкнути зараз' : 'Переглянути зараз'}
                  </button>
                </div>
              </div>

              {/* Auto sleep detection */}
              <button
                type="button"
                onClick={() => onSetAutoSleepEnabled(!autoSleepEnabled)}
                className="w-full flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left cursor-pointer"
                style={{ backgroundColor: 'var(--app-surface-muted)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Moon
                    className="h-4 w-4 shrink-0"
                    style={{ color: autoSleepEnabled ? 'var(--app-accent)' : 'var(--app-ink-muted)' }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">Авто-визначення сну</div>
                    <div className="text-[11px] text-[var(--app-ink-muted)]">
                      Оцінка сну за паузами активності екрана
                    </div>
                  </div>
                </div>
                <span
                  className="text-[11px] font-semibold px-2 py-1 rounded-lg shrink-0"
                  style={{
                    backgroundColor: autoSleepEnabled ? 'var(--app-accent)' : 'var(--app-surface-strong)',
                    color: autoSleepEnabled ? 'var(--app-accent-ink)' : 'var(--app-ink-muted)',
                  }}
                >
                  {autoSleepEnabled ? 'Увімк.' : 'Вимк.'}
                </span>
              </button>

              {/* Reduce motion */}
              <button
                type="button"
                onClick={() => onSetReduceMotion(!uiPrefs.reduceMotion)}
                className="w-full flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left cursor-pointer"
                style={{ backgroundColor: 'var(--app-surface-muted)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Sparkles
                    className="h-4 w-4 shrink-0"
                    style={{ color: uiPrefs.reduceMotion ? 'var(--app-accent)' : 'var(--app-ink-muted)' }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">Спокійні анімації</div>
                    <div className="text-[11px] text-[var(--app-ink-muted)]">
                      Вимкнути мерехтіння й плавні переходи
                    </div>
                  </div>
                </div>
                <span
                  className="text-[11px] font-semibold px-2 py-1 rounded-lg shrink-0"
                  style={{
                    backgroundColor: uiPrefs.reduceMotion ? 'var(--app-accent)' : 'var(--app-surface-strong)',
                    color: uiPrefs.reduceMotion ? 'var(--app-accent-ink)' : 'var(--app-ink-muted)',
                  }}
                >
                  {uiPrefs.reduceMotion ? 'Увімк.' : 'Вимк.'}
                </span>
              </button>
            </div>
          </section>

          {/* Quick links */}
          <section className="space-y-2">
            <div className="text-xs font-semibold text-[var(--app-ink-muted)] uppercase tracking-wider">
              Швидкий доступ
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTheme();
                }}
                className="flex min-h-[42px] items-center gap-2 rounded-xl px-3 text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
              >
                <Palette className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--app-accent)' }} />
                Фони й кольори
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProfile();
                }}
                className="flex min-h-[42px] items-center gap-2 rounded-xl px-3 text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
              >
                <User className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--app-accent)' }} />
                Профіль і кімната
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInstall();
                }}
                className="flex min-h-[42px] items-center gap-2 rounded-xl px-3 text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
              >
                <Download className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--app-accent)' }} />
                Встановити APK
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTour();
                }}
                className="flex min-h-[42px] items-center gap-2 rounded-xl px-3 text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--app-accent)' }} />
                Інструктаж
              </button>
            </div>

            <button
              type="button"
              onClick={handleHardRefresh}
              disabled={clearingCache}
              className="w-full flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${clearingCache ? 'animate-spin' : ''}`} />
              Оновити застосунок (скинути кеш)
            </button>
          </section>

          {onLogout && (
            <section className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--app-border)' }}>
              {userEmail && (
                <div className="text-[11px] text-[var(--app-ink-muted)] text-center truncate px-2">
                  Акаунт: <span className="font-mono-num">{userEmail}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="w-full flex min-h-[44px] items-center justify-center gap-2 rounded-2xl px-4 text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'rgba(214, 92, 108, 0.14)',
                  border: '1px solid rgba(214, 92, 108, 0.4)',
                  color: '#e57b8a',
                }}
              >
                <LogOut className="h-4 w-4" />
                Вийти з акаунту
              </button>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
};
