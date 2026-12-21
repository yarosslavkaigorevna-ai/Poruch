import React, { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Download,
  ExternalLink,
  Layers,
  Monitor,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  checkNativePermissions,
  isNativeAndroidApp,
  requestOverlayPermission,
  requestUsageStatsPermission,
  startNativeActivityTracking,
  startNativeOverlay,
  stopNativeActivityTracking,
  stopNativeOverlay,
  type NativePermissions,
} from '../lib/nativeBridge';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
  roomId?: string;
  memberId?: 'a' | 'b';
  petName?: string;
  statusLabel?: string;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  open,
  onClose,
  roomId = 'PORUCH',
  memberId = 'a',
  petName = 'Морі',
  statusLabel = 'Вільна',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [tab, setTab] = useState<'pwa' | 'native'>('pwa');
  const [copied, setCopied] = useState(false);

  const inNativeApk = isNativeAndroidApp();
  const [perms, setPerms] = useState<NativePermissions>({
    overlay: false,
    usageStats: false,
    ignoringBattery: false,
  });
  const [overlayRunning, setOverlayRunning] = useState(false);
  const [trackerRunning, setTrackerRunning] = useState(false);
  const [nativeMsg, setNativeMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !inNativeApk) return;
    checkNativePermissions().then(setPerms).catch(() => {});
  }, [open, inNativeApk, tab]);

  if (!open) return null;

  const appUrl = window.location.origin;

  const copyUrl = () => {
    navigator.clipboard?.writeText(appUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleToggleOverlay = async () => {
    setNativeMsg(null);
    try {
      if (overlayRunning) {
        await stopNativeOverlay();
        setOverlayRunning(false);
      } else {
        const latest = await checkNativePermissions();
        setPerms(latest);
        if (!latest.overlay) {
          await requestOverlayPermission();
          setNativeMsg('Надайте дозвіл «Поверх інших додатків» і натисніть ще раз.');
          return;
        }
        await startNativeOverlay(petName, statusLabel, '🐾');
        setOverlayRunning(true);
      }
    } catch (err) {
      setNativeMsg(err instanceof Error ? err.message : 'Не вдалося запустити бульбашку.');
    }
  };

  const handleToggleTracker = async () => {
    setNativeMsg(null);
    try {
      if (trackerRunning) {
        await stopNativeActivityTracking();
        setTrackerRunning(false);
      } else {
        const latest = await checkNativePermissions();
        setPerms(latest);
        if (!latest.usageStats) {
          await requestUsageStatsPermission();
          setNativeMsg('Увімкніть «Доступ до даних використання» для Poruch і поверніться.');
          return;
        }
        await startNativeActivityTracking(appUrl, roomId, memberId);
        setTrackerRunning(true);
      }
    } catch (err) {
      setNativeMsg(err instanceof Error ? err.message : 'Не вдалося запустити фоновий трекер.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-6 bg-black/50 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className="surface-strong relative z-10 flex w-full max-w-[540px] max-h-[90vh] flex-col rounded-3xl overflow-hidden shadow-2xl"
        style={{ border: '1px solid var(--app-border-strong)' }}
      >
        <div
          className="flex items-center justify-between gap-3 px-5 py-4"
          style={{ borderBottom: '1px solid var(--app-border)' }}
        >
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">Завантажити Poruch</h2>
            <p className="text-xs text-[var(--app-ink-muted)]">
              PWA-встановлення та глибокий Android APK (оверлей і датчики)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode switcher */}
        <div className="px-5 pt-3.5">
          <div
            className="grid grid-cols-2 gap-1 rounded-2xl p-1"
            style={{ backgroundColor: 'var(--app-surface-muted)' }}
          >
            <button
              type="button"
              onClick={() => setTab('pwa')}
              className="min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              style={
                tab === 'pwa'
                  ? { backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)' }
                  : { color: 'var(--app-ink-muted)' }
              }
            >
              Швидко (PWA / Веб)
            </button>
            <button
              type="button"
              onClick={() => setTab('native')}
              className="min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              style={
                tab === 'native'
                  ? { backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)' }
                  : { color: 'var(--app-ink-muted)' }
              }
            >
              APK: поверх додатків
            </button>
          </div>
        </div>

        <div className="soft-scroll flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'pwa' ? (
            <>
              {isInstalled ? (
                <div
                  className="rounded-2xl p-4 text-sm font-medium"
                  style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-ink)' }}
                >
                  Poruch уже встановлено як окремий застосунок на цьому пристрої.
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="btn-accent flex w-full min-h-[48px] items-center justify-center gap-2 rounded-2xl text-sm font-semibold cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Встановити Poruch зараз
                </button>
              ) : null}

              <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: 'var(--app-surface-muted)' }}>
                <div className="text-xs font-semibold">Посилання для встановлення</div>
                <div className="flex items-center gap-2">
                  <div
                    className="min-w-0 flex-1 truncate rounded-xl px-3 py-2 font-mono-num text-xs"
                    style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
                  >
                    {appUrl}
                  </div>
                  <button
                    type="button"
                    onClick={copyUrl}
                    className="btn-accent min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl cursor-pointer shrink-0"
                    title="Скопіювати посилання"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div
                  className="rounded-2xl p-3.5"
                  style={{
                    backgroundColor: isIOS ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                    border: isIOS ? '1px solid var(--app-accent)' : '1px solid transparent',
                  }}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm mb-1">
                    <Smartphone className="h-4 w-4" />
                    iPhone / iPad (Safari)
                  </div>
                  <p className="text-[var(--app-ink-muted)] leading-relaxed">
                    1. Відкрийте опубліковане посилання у Safari.<br />
                    2. Натисніть <strong>Поділитися</strong> → <strong>На екран «Домой»</strong>.<br />
                    3. Програма зʼявиться як окрема іконка й працюватиме на весь екран і офлайн.
                  </p>
                </div>

                <div className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--app-surface-muted)' }}>
                  <div className="flex items-center gap-2 font-semibold text-sm mb-1">
                    <Smartphone className="h-4 w-4" />
                    Android (Chrome / Samsung / Edge)
                  </div>
                  <p className="text-[var(--app-ink-muted)] leading-relaxed">
                    1. Відкрийте посилання у Chrome.<br />
                    2. Натисніть меню <strong>⋮</strong> → <strong>Встановити застосунок</strong> (або кнопку «Встановити Poruch зараз» вище).
                  </p>
                </div>

                <div className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--app-surface-muted)' }}>
                  <div className="flex items-center gap-2 font-semibold text-sm mb-1">
                    <Monitor className="h-4 w-4" />
                    Windows / macOS
                  </div>
                  <p className="text-[var(--app-ink-muted)] leading-relaxed">
                    У Chrome або Edge натисніть іконку встановлення праворуч в адресному рядку.
                  </p>
                </div>

                <div
                  className="rounded-2xl p-3.5 space-y-2"
                  style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
                >
                  <div className="font-semibold text-sm">Звичайний APK без фонових датчиків</div>
                  <p className="text-[var(--app-ink-muted)] leading-relaxed">
                    Опублікуйте застосунок і вставте посилання в <strong>PWABuilder</strong> — отримаєте `.apk` за хвилину. Якщо потрібна плаваюча бульбашка поверх інших додатків і повне зчитування активності, відкрийте вкладку <strong>«APK: поверх додатків»</strong>.
                  </p>
                  <a
                    href="https://www.pwabuilder.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold hover:underline"
                    style={{ color: 'var(--app-accent)' }}
                  >
                    Відкрити PWABuilder
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3.5 text-xs">
              <div
                className="rounded-2xl p-3.5 space-y-1"
                style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-ink)' }}
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <ShieldCheck className="h-4 w-4" />
                  {inNativeApk
                    ? 'Запущено нативний Android APK'
                    : 'Нативні модулі вже підготовлені в проєкті'}
                </div>
                <p className="text-[var(--app-ink-muted)] leading-relaxed">
                  {inNativeApk
                    ? 'Надайте два системні дозволи нижче, щоб тваринка плавала поверх інших додатків, а активність телефону синхронізувалась автоматично.'
                    : 'У браузері система блокує показ поверх інших програм і доступ до активних додатків. У проєкт уже додано готові Kotlin-сервіси (оверлей + трекер використання + серверний приймач) для збірки повноцінного APK через Capacitor та Android Studio.'}
                </p>
              </div>

              {inNativeApk ? (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleToggleOverlay}
                    className="flex w-full min-h-[52px] items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left cursor-pointer"
                    style={{
                      backgroundColor: 'var(--app-surface-muted)',
                      border: overlayRunning ? '1px solid var(--app-accent)' : '1px solid transparent',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Layers className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">Тваринка поверх інших додатків</div>
                        <div className="text-[11px] text-[var(--app-ink-muted)]">
                          {perms.overlay ? 'Дозвіл надано' : 'Потрібен системний дозвіл'}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold whitespace-nowrap" style={{ color: 'var(--app-accent)' }}>
                      {overlayRunning ? 'Вимкнути' : 'Увімкнути'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleTracker}
                    className="flex w-full min-h-[52px] items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left cursor-pointer"
                    style={{
                      backgroundColor: 'var(--app-surface-muted)',
                      border: trackerRunning ? '1px solid var(--app-accent)' : '1px solid transparent',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Activity className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">Фонове зчитування активності й сну</div>
                        <div className="text-[11px] text-[var(--app-ink-muted)]">
                          {perms.usageStats ? 'Доступ до статистики відкрито' : 'Потрібен доступ Usage Access'}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold whitespace-nowrap" style={{ color: 'var(--app-accent)' }}>
                      {trackerRunning ? 'Зупинити' : 'Запустити'}
                    </span>
                  </button>

                  {nativeMsg && (
                    <div
                      className="rounded-xl px-3 py-2 text-xs"
                      style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
                    >
                      {nativeMsg}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="rounded-2xl p-3.5 space-y-2" style={{ backgroundColor: 'var(--app-surface-muted)' }}>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Layers className="h-4 w-4" />
                      Що працює в нативному APK
                    </div>
                    <p className="text-[var(--app-ink-muted)] leading-relaxed">
                      • <strong>Плаваюча бульбашка тваринки</strong> поверх Telegram, YouTube, ігор і браузера (перетягується пальцем і відкриває Poruch по тапу).<br />
                      • <strong>Повне зчитування активності</strong>: блокування/розблокування екрана, активний застосунок (школа, музика, відео, дорога) та автоматичний запис сну навіть при закритому вікні.
                    </p>
                  </div>

                  <div className="rounded-2xl p-3.5 space-y-2" style={{ backgroundColor: 'var(--app-surface-muted)' }}>
                    <div className="text-sm font-semibold">Як отримати готовий APK без Android Studio</div>
                    <p className="text-[var(--app-ink-muted)] leading-relaxed">
                      1. <strong>Опублікуйте</strong> Poruch, щоб запрацював онлайн-сервер.<br />
                      2. Натисніть <strong>GitHub</strong> і завантажте проєкт у свій репозиторій.<br />
                      3. Відкрийте вкладку <strong>Actions → Build Poruch Android APK</strong> — хмарний збирач сам збере <code className="font-mono-num">app-debug.apk</code> (~4 хв).<br />
                      4. Скачайте файл <strong>Poruch-Android-APK</strong> і встановіть на Android.
                    </p>
                  </div>

                  <div
                    className="rounded-2xl p-3.5 space-y-2"
                    style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
                  >
                    <div className="font-semibold">Адреса сервера для capacitor.config.ts</div>
                    <div className="flex items-center gap-2">
                      <div
                        className="min-w-0 flex-1 truncate rounded-xl px-3 py-2 font-mono-num text-[11px]"
                        style={{ backgroundColor: 'var(--app-surface-muted)' }}
                      >
                        {appUrl}
                      </div>
                      <button
                        type="button"
                        onClick={copyUrl}
                        className="btn-accent min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl cursor-pointer shrink-0"
                        title="Скопіювати адресу"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
