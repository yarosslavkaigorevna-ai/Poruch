import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Cake,
  CalendarDays,
  Download,
  Gift,
  Heart,
  HeartHandshake,
  Home,
  Loader2,
  Menu,
  MessageCircle,
  Moon,
  MoonStar,
  Palette,
  PlaySquare,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { AuthGateScreen } from './components/AuthGateScreen';
import { BucketAndSettings } from './components/BucketAndSettings';
import { CareNudgesCard } from './components/CareNudgesCard';
import { ChatPanel } from './components/ChatPanel';
import { DailySongCard } from './components/DailySongCard';
import { DrawingBoardPanel } from './components/DrawingBoardPanel';
import { InstallAppModal } from './components/InstallAppModal';
import { InviteGateView } from './components/InviteGateView';
import { MoodJarPanel } from './components/MoodJarPanel';
import { OnboardingWizard } from './components/OnboardingWizard';
import { PetStageCard } from './components/PetStageCard';
import { PrivatePlansPanel } from './components/PrivatePlansPanel';
import { SettingsMenuDrawer } from './components/SettingsMenuDrawer';
import { SharedSchedulePanel } from './components/SharedSchedulePanel';
import { SleepTrackerPanel } from './components/SleepTrackerPanel';
import { WallpaperThemeDrawer } from './components/WallpaperThemeDrawer';
import { WatchTogetherPanel } from './components/WatchTogetherPanel';
import { WeatherPairCard } from './components/WeatherPairCard';
import { NUDGE_OPTIONS, STATUS_OPTIONS } from './constants';
import { useAdaptiveTheme } from './hooks/useAdaptiveTheme';
import { useFirebaseAuth } from './hooks/useFirebaseAuth';
import { useFirebaseRoomSync } from './hooks/useFirebaseRoomSync';
import { useSleepDetector } from './hooks/useSleepDetector';
import { getDaysUntilBirthday, pluralizeDaysUa } from './lib/birthday';
import { normalizeInviteCode } from './lib/distance';
import { getLocalizedStatusShort, tr, useAppLanguage } from './lib/i18n';
import {
  getNotificationPermissionState,
  getNotificationsPref,
  requestPoruchNotificationPermission,
  sendPoruchNotification,
  setNotificationsPref,
} from './lib/notifications';
import { useUiPrefs } from './lib/uiPrefs';
import type { MemberId, NudgeKey } from './types';

type TabKey = 'home' | 'chat' | 'together' | 'mood' | 'sleep' | 'plans' | 'ideas';

function getInviteCodeFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('invite');
    if (!raw) return '';
    const cleaned = normalizeInviteCode(raw);
    return cleaned && cleaned !== 'PORUCH' ? cleaned : '';
  } catch {
    return '';
  }
}

export default function App() {
  const { lang, setLang } = useAppLanguage();
  const uiPrefs = useUiPrefs();
  const [inviteCodeFromUrl] = useState<string>(getInviteCodeFromUrl);

  const authState = useFirebaseAuth();
  const activeRoomId = authState.profile?.roomId || null;
  const memberId: MemberId = authState.profile?.memberSlot || 'a';

  const sync = useFirebaseRoomSync(activeRoomId, memberId, (mirror) => {
    authState.updateAccountProfile(mirror);
  });

  const theme = useAdaptiveTheme(memberId);
  const sleep = useSleepDetector(memberId, sync.pingActivity, (suggestedStatus) => {
    if (!activeRoomId) return;
    sync.updateMember({
      status: suggestedStatus,
      isSleeping: suggestedStatus === 'sleep',
      sleepStartedAt: suggestedStatus === 'sleep' ? Date.now() : null,
    });
  });

  const [tab, setTab] = useState<TabKey>('home');
  const [themeOpen, setThemeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [wishlistView, setWishlistView] = useState<'mine' | 'friend'>('mine');
  const [notifEnabled, setNotifEnabled] = useState(
    () => getNotificationsPref() && getNotificationPermissionState() === 'granted'
  );

  // Sync user's saved language preference from profile once loaded
  const syncedLangRef = useRef(false);
  useEffect(() => {
    if (authState.profile?.language && !syncedLangRef.current) {
      syncedLangRef.current = true;
      setLang(authState.profile.language);
    }
  }, [authState.profile?.language, setLang]);

  const handleSetLang = (nextLang: typeof lang) => {
    setLang(nextLang);
    if (authState.user && authState.profile) {
      authState.updateAccountProfile({ language: nextLang });
    }
  };

  // Clean ?invite= from URL once paired so refreshes land directly in the room
  useEffect(() => {
    if (activeRoomId && window.location.search.includes('invite=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', url.toString());
    }
  }, [activeRoomId]);

  const handleToggleNotifications = async () => {
    if (notifEnabled) {
      setNotificationsPref(false);
      setNotifEnabled(false);
      return;
    }
    const perm = await requestPoruchNotificationPermission();
    if (perm === 'granted') {
      setNotificationsPref(true);
      setNotifEnabled(true);
      sendPoruchNotification({
        title: 'Poruch ♥',
        body: 'Сповіщення увімкнено — ти отримуватимеш повідомлення від друга зі значком сердечка.',
        tag: 'poruch-welcome-notif',
      });
    }
  };

  const handleSendNudge = (key: NudgeKey, _label: string, text: string) => {
    sync.sendMessage(text, { kind: 'nudge', nudgeKey: key });
  };

  const me = sync.room?.members[memberId] || authState.soloMemberProfile;
  const friendId: MemberId = memberId === 'a' ? 'b' : 'a';
  const friend = sync.room?.members[friendId] || null;

  // Fire real heart-icon notification when friend sends a message or emoji nudge
  useEffect(() => {
    const msg = sync.lastIncomingMessage;
    if (!msg || !friend) return;
    if (document.visibilityState === 'visible' && tab === 'chat') return;
    sendPoruchNotification({
      title: msg.kind === 'nudge' ? `${friend.name} нагадує про себе` : friend.name,
      body: msg.text,
      tag: msg.id.startsWith('care-msg-') ? `poruch-care-${msg.id.slice(9)}` : `poruch-msg-${msg.id}`,
    });
  }, [sync.lastIncomingMessage, friend, tab]);

  // Fire heart-icon notification when a seasonal care note arrives from friend
  useEffect(() => {
    const care = sync.lastCareNote;
    if (!care || !friend) return;
    sendPoruchNotification({
      title: `${care.emoji} Турбота від ${friend.name}`,
      body: care.text,
      tag: `poruch-care-${care.id}`,
    });
  }, [sync.lastCareNote, friend]);

  // Immediately notify friend when status switches to "offended" or offended reason is updated
  const prevFriendOffendedRef = useRef<{ status?: string; reason?: string } | null>(null);
  useEffect(() => {
    if (!friend) return;
    const prev = prevFriendOffendedRef.current;
    const curStatus = friend.status;
    const curReason = friend.offendedReason || '';
    if (prev && curStatus === 'offended' && (prev.status !== 'offended' || prev.reason !== curReason)) {
      const label = getLocalizedStatusShort('offended', lang, friend.gender);
      sendPoruchNotification({
        title: `🥺 ${friend.name}: ${label}`,
        body: curReason ? `Причина: ${curReason}` : 'Зайди в Poruch і підтримай друга.',
        tag: `poruch-offended-${friend.lastSeen || Date.now()}`,
      });
    }
    prevFriendOffendedRef.current = { status: curStatus, reason: curReason };
  }, [friend?.status, friend?.offendedReason, friend?.name, friend?.gender, friend?.lastSeen, lang]);

  // Birthday reminder (30 days before birthday)
  const myBdayDays = getDaysUntilBirthday(me?.birthday);
  const friendBdayDays = getDaysUntilBirthday(friend?.birthday);
  const myBdaySoon = myBdayDays !== null && myBdayDays <= 30;
  const friendBdaySoon = friendBdayDays !== null && friendBdayDays <= 30;

  useEffect(() => {
    if (!sync.isPaired || (!myBdaySoon && !friendBdaySoon)) return;
    const todayKey = `poruch_bday_notif_${new Date().toISOString().slice(0, 10)}_${memberId}`;
    if (localStorage.getItem(todayKey) === '1') return;
    const body = myBdaySoon
      ? `До твого дня народження ${myBdayDays === 0 ? 'вже сьогодні' : `залишилось ${pluralizeDaysUa(myBdayDays!)}`}! Склади чек-лист подарунків для друга.`
      : `У ${friend?.name || 'друга'} день народження ${friendBdayDays === 0 ? 'сьогодні' : `через ${pluralizeDaysUa(friendBdayDays!)}`}! Переглянь вішліст.`;
    sendPoruchNotification({
      title: 'Poruch · Скоро день народження',
      body,
      tag: 'poruch-bday',
    }).then((sent) => {
      if (sent) localStorage.setItem(todayKey, '1');
    });
  }, [sync.isPaired, me, friend, myBdaySoon, myBdayDays, friendBdaySoon, friendBdayDays, memberId]);

  const backgroundStyle = theme.config.customImageUrl
    ? { backgroundImage: `url(${theme.config.customImageUrl})` }
    : theme.activePreset.kind === 'image' && theme.activePreset.src
    ? { backgroundImage: `url(${theme.activePreset.src})` }
    : { backgroundImage: theme.activePreset.gradient };

  const navItems: Array<{ key: TabKey; label: string; shortLabel: string; icon: typeof Home }> = [
    { key: 'home', label: tr(lang, 'navHome'), shortLabel: tr(lang, 'navHome'), icon: Home },
    { key: 'chat', label: tr(lang, 'navChat'), shortLabel: tr(lang, 'navChat'), icon: MessageCircle },
    { key: 'together', label: tr(lang, 'navTogether'), shortLabel: tr(lang, 'navTogether'), icon: PlaySquare },
    { key: 'mood', label: tr(lang, 'navMood'), shortLabel: tr(lang, 'navMood'), icon: Sparkles },
    { key: 'sleep', label: tr(lang, 'navSleep'), shortLabel: tr(lang, 'navSleep'), icon: Moon },
    { key: 'plans', label: tr(lang, 'navPlans'), shortLabel: tr(lang, 'navPlans'), icon: CalendarDays },
    { key: 'ideas', label: tr(lang, 'navIdeas'), shortLabel: tr(lang, 'navIdeas'), icon: HeartHandshake },
  ];

  // 1) Loading auth state
  if (!authState.authReady) {
    return (
      <div className="dark starry-backdrop relative min-h-screen w-full flex items-center justify-center p-6">
        <div className="starry-layer-a" aria-hidden="true" />
        <div className="starry-layer-b" aria-hidden="true" />
        <div className="surface-strong relative z-10 rounded-3xl px-8 py-7 flex flex-col items-center gap-3 text-center">
          <Heart className="h-7 w-7 fill-current" style={{ color: 'var(--app-accent)' }} />
          <div className="font-display text-lg font-bold">Poruch</div>
          <Loader2 className="h-4 w-4 animate-spin text-[var(--app-ink-muted)]" />
        </div>
      </div>
    );
  }

  // 2) Mandatory Registration / Login Gate on new devices (or when Firebase isn't configured yet)
  if (!authState.isConfigured || !authState.user) {
    return (
      <AuthGateScreen
        lang={lang}
        onSetLang={handleSetLang}
        inviteCodeFromUrl={inviteCodeFromUrl}
        isConfigured={authState.isConfigured}
        busy={authState.busy}
        onLogin={authState.login}
        onRegister={authState.register}
      />
    );
  }

  const displayRoomId = activeRoomId || authState.profile?.inviteCode || 'PORUCH';
  const showPairedWorkspace = Boolean(activeRoomId && sync.room && sync.isPaired && me && friend);

  return (
    <div className="relative min-h-screen w-full overflow-x-clip">
      {/* Full-bleed Adaptive Wallpaper Backdrop (or Starry Night at 20:00) */}
      {theme.isStarryNight ? (
        <div aria-hidden="true" className="starry-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="starry-layer-a" />
          <div className="starry-layer-b" />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat transition-[background-image] duration-500"
          style={backgroundStyle}
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-colors duration-300"
        style={{ backgroundColor: 'var(--app-scrim)' }}
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Clean 3-zone Top Navigation Bar with always-visible 3-lines Settings button */}
        <header
          className="sticky top-0 z-30 h-14 px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2 sm:gap-3 lg:gap-4"
          style={{
            backgroundColor: 'var(--app-surface)',
            borderBottom: '1px solid var(--app-border)',
            backdropFilter: 'blur(var(--app-blur))',
            WebkitBackdropFilter: 'blur(var(--app-blur))',
          }}
        >
          <button
            type="button"
            onClick={() => setTab('home')}
            className="font-display text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          >
            Poruch
          </button>

          {showPairedWorkspace ? (
            <nav className="hidden lg:flex items-center gap-4 xl:gap-6 min-w-0 text-sm font-medium">
              {navItems.map((item) => {
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    className="relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    style={{ color: active ? 'var(--app-ink)' : 'var(--app-ink-muted)' }}
                  >
                    {item.label}
                    {active && (
                      <span
                        className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full"
                        style={{ backgroundColor: 'var(--app-accent)' }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          ) : (
            <div className="hidden lg:block text-xs font-medium text-[var(--app-ink-muted)] whitespace-nowrap">
              {tr(lang, 'waitingPair')}
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => theme.setNightPreview((v) => !v)}
              title={theme.isStarryNight ? 'Вимкнути зоряну ніч' : 'Увімкнути зоряну ніч'}
              aria-label="Перемкнути зоряну ніч"
              className="hidden xl:inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl shrink-0 cursor-pointer"
              style={{
                backgroundColor: theme.isStarryNight ? 'var(--app-accent-soft)' : 'var(--app-surface-strong)',
                border: theme.isStarryNight ? '1px solid var(--app-accent)' : '1px solid var(--app-border)',
                color: theme.isStarryNight ? 'var(--app-accent)' : 'var(--app-ink-muted)',
              }}
            >
              <MoonStar className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleNotifications}
              title={notifEnabled ? 'Сповіщення зі значком сердечка увімкнено' : 'Увімкнути сповіщення'}
              aria-label={notifEnabled ? 'Вимкнути сповіщення' : 'Увімкнути сповіщення'}
              className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] items-center justify-center rounded-xl shrink-0 cursor-pointer"
              style={{
                backgroundColor: notifEnabled ? 'var(--app-accent-soft)' : 'var(--app-surface-strong)',
                border: notifEnabled ? '1px solid var(--app-accent)' : '1px solid var(--app-border)',
                color: notifEnabled ? 'var(--app-accent)' : 'var(--app-ink-muted)',
              }}
            >
              {notifEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setInstallOpen(true)}
              title="Завантажити Poruch як програму"
              aria-label="Завантажити Poruch"
              className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] xl:px-3 items-center justify-center gap-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--app-surface-strong)',
                border: '1px solid var(--app-border)',
                color: 'var(--app-ink)',
              }}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{tr(lang, 'downloadBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => setThemeOpen(true)}
              aria-label={tr(lang, 'themeBtn')}
              title={tr(lang, 'themeBtn')}
              className="btn-accent inline-flex min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] xl:px-3.5 items-center justify-center gap-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{tr(lang, 'themeBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Налаштування (мова, шрифт, вихід)"
              aria-label="Відкрити меню налаштувань"
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl shrink-0 cursor-pointer"
              style={{
                backgroundColor: settingsOpen ? 'var(--app-accent-soft)' : 'var(--app-surface-strong)',
                border: settingsOpen ? '1.5px solid var(--app-accent)' : '1px solid var(--app-border-strong)',
                color: settingsOpen ? 'var(--app-accent)' : 'var(--app-ink)',
              }}
            >
              <Menu className="h-[18px] w-[18px]" strokeWidth={2.2} />
            </button>
          </div>
        </header>

        {/* Main responsive content canvas */}
        <main className="mx-auto w-full max-w-[1220px] flex-1 px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-12">
          {!sync.effectiveOnline && (
            <div
              className="mb-4 flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--app-surface-strong)',
                border: '1px solid var(--app-accent)',
                color: 'var(--app-ink)',
              }}
            >
              <WifiOff className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent)' }} />
              <span>
                Офлайн-режим: усі твої повідомлення зберігаються локально
                {sync.pendingCount > 0 ? ` (${sync.pendingCount} у черзі)` : ''} і синхронізуються автоматично.
              </span>
            </div>
          )}

          {!authState.profile || !me ? (
            <div className="surface-panel rounded-3xl p-12 text-center">
              <Loader2 className="h-5 w-5 animate-spin mx-auto mb-3" style={{ color: 'var(--app-accent)' }} />
              <div className="font-display text-lg font-bold">Завантажуємо твій профіль…</div>
            </div>
          ) : !activeRoomId ? (
            <InviteGateView
              lang={lang}
              inviteCode={authState.profile.inviteCode}
              initialFriendCode={inviteCodeFromUrl}
              me={me}
              busy={authState.busy}
              onJoinByCode={authState.joinByCode}
              onOpenTheme={() => setThemeOpen(true)}
              onLogout={authState.logout}
            />
          ) : !sync.room || !friend ? (
            <div className="surface-panel rounded-3xl p-12 text-center">
              <Loader2 className="h-5 w-5 animate-spin mx-auto mb-3" style={{ color: 'var(--app-accent)' }} />
              <div className="font-display text-lg font-bold">Відкриваємо вашу кімнату…</div>
              <p className="mt-1 text-xs text-[var(--app-ink-muted)]">
                Синхронізація з Firebase Cloud Firestore
              </p>
            </div>
          ) : (
            <>
              {(myBdaySoon || friendBdaySoon) && tab !== 'ideas' && (
                <div className="mb-4 space-y-2.5">
                  {myBdaySoon && (
                    <div
                      className="surface-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3"
                      style={{ border: '1px solid var(--app-accent)' }}
                    >
                      <div className="flex items-center gap-2.5 text-xs sm:text-sm min-w-0">
                        <Cake className="h-5 w-5 shrink-0" style={{ color: 'var(--app-accent)' }} />
                        <span>
                          <strong>
                            {myBdayDays === 0
                              ? 'З днем народження! 🎉'
                              : `До твого дня народження — ${pluralizeDaysUa(myBdayDays!)}!`}
                          </strong>{' '}
                          <span className="text-[var(--app-ink-muted)]">
                            Склади чек-лист подарунків, щоб {friend.name} міг(ла) обрати сюрприз.
                          </span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setWishlistView('mine');
                          setTab('ideas');
                        }}
                        className="btn-accent inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <Gift className="h-3.5 w-3.5" />
                        {tr(lang, 'bdayMakeList')}
                      </button>
                    </div>
                  )}

                  {friendBdaySoon && (
                    <div
                      className="surface-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3"
                      style={{ border: '1px solid var(--app-border-strong)' }}
                    >
                      <div className="flex items-center gap-2.5 text-xs sm:text-sm min-w-0">
                        <Gift className="h-5 w-5 shrink-0" style={{ color: 'var(--app-accent)' }} />
                        <span>
                          <strong>
                            {friendBdayDays === 0
                              ? `Сьогодні день народження у ${friend.name}! 🎂`
                              : `Скоро день народження у ${friend.name} — через ${pluralizeDaysUa(friendBdayDays!)}`}
                          </strong>{' '}
                          <span className="text-[var(--app-ink-muted)]">
                            Заглянь у чек-лист і обери подарунок.
                          </span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setWishlistView('friend');
                          setTab('ideas');
                        }}
                        className="btn-accent inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {tr(lang, 'bdayFriendOpen')}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {tab === 'home' && (
                <div className="space-y-5">
                  <PetStageCard
                    lang={lang}
                    roomId={displayRoomId}
                    me={me}
                    friend={friend}
                    distanceKm={sync.room.distanceKm}
                    startedAt={sync.room.startedAt}
                    lastNudge={sync.lastNudge}
                    autoPetStatus={sleep.autoPetStatus}
                    schoolHoursEnabled={sleep.schoolHoursEnabled}
                    schoolStart={sleep.schoolStart}
                    schoolEnd={sleep.schoolEnd}
                    onSetAutoPetStatus={sleep.setAutoPetStatus}
                    onSetSchoolHoursEnabled={sleep.setSchoolHoursEnabled}
                    onSetSchoolHours={sleep.setSchoolHours}
                    onUpdateMe={sync.updateMember}
                    onInteractPet={sync.interactPet}
                    onSendNudge={handleSendNudge}
                    onSendOffended={(reason) => {
                      const label = getLocalizedStatusShort('offended', lang, me.gender);
                      const msgText = reason ? `🥺 ${label}. Причина: ${reason}` : `🥺 ${label}`;
                      sync.sendMessage(msgText, { kind: 'nudge', nudgeKey: 'attention' });
                    }}
                    onOpenChat={() => setTab('chat')}
                    onOpenTheme={() => setThemeOpen(true)}
                    onOpenProfile={() => setTab('ideas')}
                  />

                  <WeatherPairCard me={me} friend={friend} />

                  <DailySongCard
                    dailySongs={sync.room.dailySongs || []}
                    me={me}
                    friend={friend}
                    onSetSong={sync.setDailySong}
                    onDeleteSong={sync.deleteDailySong}
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-7 space-y-5">
                      <CareNudgesCard
                        careNotes={sync.room.careNotes || []}
                        me={me}
                        friend={friend}
                        onSendCare={sync.sendCareNote}
                        onOpenChat={() => setTab('chat')}
                      />

                      <DrawingBoardPanel
                        roomId={displayRoomId}
                        drawing={sync.room.drawing}
                        me={me}
                        friend={friend}
                        onUpdateDrawing={sync.updateDrawing}
                      />
                    </div>

                    <div className="lg:col-span-5 space-y-4">
                      <button
                        type="button"
                        onClick={() => setTab('together')}
                        className="surface-panel w-full rounded-3xl p-5 text-left cursor-pointer transition-transform hover:scale-[1.01]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-base font-bold">Кімната разом</span>
                          <span className="text-xs text-[var(--app-ink-muted)]">
                            {sync.room.media.isPlaying ? 'Відтворюється' : 'На паузі'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[var(--app-ink-muted)] leading-relaxed">
                          {sync.room.media.mode === 'music'
                            ? 'Синхронна атмосфера й музика або власний трек.'
                            : `Відео: ${sync.room.media.videoTitle || 'Вечірній кінозал'}`}
                        </p>
                      </button>

                      <div className="surface-panel rounded-3xl p-5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs text-[var(--app-ink-muted)]">Код вашої кімнати</div>
                          <div className="font-mono-num text-base font-medium tracking-wider">
                            {displayRoomId}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('ideas')}
                          className="min-h-[38px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                          style={{
                            backgroundColor: 'var(--app-surface-strong)',
                            border: '1px solid var(--app-border)',
                          }}
                        >
                          Налаштувати
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'chat' && (
                <div className="space-y-4">
                  <div className="surface-panel rounded-2xl p-3 flex flex-wrap gap-1.5">
                    {NUDGE_OPTIONS.map((nudge) => (
                      <button
                        key={nudge.key}
                        onClick={() => handleSendNudge(nudge.key, nudge.label, nudge.message)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap cursor-pointer"
                        style={{
                          backgroundColor: 'var(--app-surface-strong)',
                          border: '1px solid var(--app-border)',
                        }}
                      >
                        <span>{nudge.emoji}</span>
                        {nudge.label}
                      </button>
                    ))}
                  </div>
                  <ChatPanel
                    messages={sync.room.messages}
                    me={me}
                    friend={friend}
                    connected={sync.connected}
                    effectiveOnline={sync.effectiveOnline}
                    offlineModeSimulated={sync.offlineModeSimulated}
                    pendingCount={sync.pendingCount}
                    onToggleOfflineSim={() => sync.setOfflineModeSimulated((v) => !v)}
                    onSend={sync.sendMessage}
                    onReact={sync.reactMessage}
                  />
                </div>
              )}

              {tab === 'together' && (
                <WatchTogetherPanel
                  media={sync.room.media}
                  playlist={sync.room.playlist || []}
                  me={me}
                  friend={friend}
                  lastBurst={sync.lastBurst}
                  onUpdateMedia={sync.updateMedia}
                  onSendBurst={sync.sendMediaBurst}
                  onAddPlaylistTrack={sync.addPlaylistTrack}
                  onDeletePlaylistTrack={sync.deletePlaylistTrack}
                />
              )}

              {tab === 'mood' && (
                <MoodJarPanel
                  moods={sync.room.moods}
                  me={me}
                  friend={friend}
                  isDark={theme.effectiveMode === 'dark'}
                  onAddMood={sync.addMood}
                  onDeleteMood={sync.deleteMood}
                />
              )}

              {tab === 'sleep' && (
                <SleepTrackerPanel
                  sleepLogs={sync.room.sleepLogs}
                  me={me}
                  friend={friend}
                  autoEnabled={sleep.autoEnabled}
                  minSleepMinutes={sleep.minSleepMinutes}
                  lastActiveAt={sleep.lastActiveAt}
                  candidate={sleep.candidate}
                  onSetAutoEnabled={sleep.setAutoEnabled}
                  onSetMinSleepMinutes={sleep.setMinSleepMinutes}
                  onDismissCandidate={sleep.dismissCandidate}
                  onUpdateMe={sync.updateMember}
                  onAddSleep={sync.addSleepLog}
                  onDeleteSleep={sync.deleteSleepLog}
                />
              )}

              {tab === 'plans' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7">
                    <SharedSchedulePanel
                      schedule={sync.room.schedule || []}
                      me={me}
                      friend={friend}
                      onAddEntry={sync.addScheduleEntry}
                      onDeleteEntry={sync.deleteScheduleEntry}
                    />
                  </div>
                  <div className="lg:col-span-5">
                    <PrivatePlansPanel roomId={displayRoomId} memberId={memberId} />
                  </div>
                </div>
              )}

              {tab === 'ideas' && (
                <BucketAndSettings
                  lang={lang}
                  onSetLang={handleSetLang}
                  roomId={displayRoomId}
                  me={me}
                  friend={friend}
                  distanceKm={sync.room.distanceKm}
                  startedAt={sync.room.startedAt}
                  bucketList={sync.room.bucketList}
                  wishlist={sync.room.wishlist || []}
                  initialWishlistView={wishlistView}
                  onAddWishlist={sync.addWishlistItem}
                  onToggleReserveWishlist={sync.toggleReserveWishlistItem}
                  onDeleteWishlist={sync.deleteWishlistItem}
                  onUpdateMe={sync.updateMember}
                  onUpdateRoomMeta={sync.updateRoomMeta}
                  onAddBucket={sync.addBucketItem}
                  onToggleBucket={sync.toggleBucketItem}
                  onDeleteBucket={sync.deleteBucketItem}
                  onOpenOnboarding={() => setTourOpen(true)}
                  onOpenTour={() => setTourOpen(true)}
                />
              )}
            </>
          )}
        </main>

        {/* Mobile Bottom Tab Navigation (only shown once paired) */}
        {showPairedWorkspace && (
          <nav
            className="lg:hidden fixed bottom-0 left-0 right-0 z-40 grid grid-cols-7 items-center h-16 pb-safe"
            style={{
              backgroundColor: 'var(--app-surface-strong)',
              borderTop: '1px solid var(--app-border)',
              backdropFilter: 'blur(var(--app-blur))',
              WebkitBackdropFilter: 'blur(var(--app-blur))',
            }}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 cursor-pointer"
                  style={{ color: active ? 'var(--app-accent)' : 'var(--app-ink-muted)' }}
                >
                  <Icon className="h-[19px] w-[19px]" />
                  <span className="text-[10px] font-medium tracking-tight truncate max-w-full px-0.5">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Per-Participant Wallpaper & Adaptive Palette Drawer */}
      <WallpaperThemeDrawer
        open={themeOpen}
        memberName={me?.name || 'тебе'}
        config={theme.config}
        effectiveMode={theme.effectiveMode}
        extracting={theme.extracting}
        onClose={() => setThemeOpen(false)}
        onSelectPreset={theme.selectPreset}
        onUploadFile={theme.uploadGalleryWallpaper}
        onSetModeOverride={theme.setModeOverride}
        onSetDimPercent={theme.setDimPercent}
        onSetBlurPx={theme.setBlurPx}
        onSetCustomAccent={theme.setCustomAccent}
        autoNightEnabled={theme.autoNightEnabled}
        nightStartHour={theme.nightStartHour}
        nightPreview={theme.nightPreview}
        isStarryNight={theme.isStarryNight}
        onSetAutoNightEnabled={theme.setAutoNightEnabled}
        onSetNightStartHour={theme.setNightStartHour}
        onToggleNightPreview={() => theme.setNightPreview((v) => !v)}
      />

      <SettingsMenuDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        lang={lang}
        onSetLang={handleSetLang}
        uiPrefs={uiPrefs.prefs}
        onSetFontPreset={uiPrefs.setFontPreset}
        onSetFontScale={uiPrefs.setFontScale}
        onSetReduceMotion={uiPrefs.setReduceMotion}
        onResetUiPrefs={uiPrefs.resetPrefs}
        notifEnabled={notifEnabled}
        onToggleNotifications={handleToggleNotifications}
        autoSleepEnabled={sleep.autoEnabled}
        onSetAutoSleepEnabled={sleep.setAutoEnabled}
        autoNightEnabled={theme.autoNightEnabled}
        nightStartHour={theme.nightStartHour}
        isStarryNight={theme.isStarryNight}
        onSetAutoNightEnabled={theme.setAutoNightEnabled}
        onSetNightStartHour={theme.setNightStartHour}
        onToggleNightPreview={() => theme.setNightPreview((v) => !v)}
        onOpenTheme={() => setThemeOpen(true)}
        onOpenProfile={() => setTab('ideas')}
        onOpenInstall={() => setInstallOpen(true)}
        onOpenTour={() => setTourOpen(true)}
        userEmail={authState.user.email}
        onLogout={authState.logout}
      />

      <InstallAppModal
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        roomId={displayRoomId}
        memberId={memberId}
        petName={me?.petName || 'Морі'}
        statusLabel={
          me ? getLocalizedStatusShort(me.status, lang, me.gender) : STATUS_OPTIONS[0].short
        }
      />

      {me && tourOpen && (
        <OnboardingWizard
          open={tourOpen}
          initialMode="tour"
          lang={lang}
          onSetLang={handleSetLang}
          roomId={displayRoomId}
          memberId={memberId}
          me={me}
          onPaired={() => {}}
          onUpdateMe={sync.updateMember}
          onUploadWallpaper={theme.uploadGalleryWallpaper}
          onComplete={(goToTab) => {
            setTourOpen(false);
            if (goToTab) setTab(goToTab);
          }}
        />
      )}
    </div>
  );
}
