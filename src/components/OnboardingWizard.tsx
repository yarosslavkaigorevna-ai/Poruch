import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Copy,
  HeartHandshake,
  Home,
  ImagePlus,
  KeyRound,
  MessageCircle,
  Moon,
  Palette,
  PlaySquare,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { COMMON_TIMEZONES, PET_ASSETS } from '../constants';
import { getGenderLabel, LANGUAGE_OPTIONS, tr } from '../lib/i18n';
import { compressImageFile } from '../lib/themeEngine';
import type { AppLanguage, MemberGender, MemberId, MemberProfile, PetKind, RoomState } from '../types';

export type OnboardingStartTab = 'home' | 'chat' | 'together' | 'mood' | 'sleep' | 'ideas';

interface OnboardingWizardProps {
  open: boolean;
  initialMode?: 'full' | 'tour' | 'join';
  lang: AppLanguage;
  onSetLang: (lang: AppLanguage) => void;
  roomId: string;
  memberId: MemberId;
  me: MemberProfile;
  onPaired: (roomId: string, memberId: MemberId, state?: RoomState) => void;
  onUpdateMe: (patch: Partial<Omit<MemberProfile, 'id' | 'online'>>) => void;
  onUploadWallpaper: (file: File) => void;
  onComplete: (goToTab?: OnboardingStartTab) => void;
}

const TOUR_SLIDES: Array<{
  tab: OnboardingStartTab;
  icon: typeof Home;
  title: string;
  subtitle: string;
  howTo: string;
}> = [
  {
    tab: 'home',
    icon: Home,
    title: '01. Тваринки та статуси',
    subtitle: 'Двоє віртуальних друзів на головному екрані',
    howTo:
      'Обирай свій статус («Вільна», «Зайнята в школі», «Спить») або увімкни авто-визначення за активністю телефону й розкладом уроків. Кнопки «Сумую» і «Мало уваги» одразу викликають реакцію у тваринки друга.',
  },
  {
    tab: 'chat',
    icon: MessageCircle,
    title: '02. Чат онлайн і офлайн',
    subtitle: 'Листуйтесь навіть коли немає мережі',
    howTo:
      'Якщо зникає інтернет, повідомлення зберігаються в локальній черзі та автоматично надсилаються при поверненні звʼязку. На кожне повідомлення можна відповісти або поставити реакцію.',
  },
  {
    tab: 'together',
    icon: PlaySquare,
    title: '03. Музика і фільми разом',
    subtitle: 'Spotify, Telegram, свої треки й кінозал',
    howTo:
      'Вставляй посилання на треки чи плейлисти Spotify, пости Telegram або завантажуй MP3-файли зі свого телефону. Для фільмів додай YouTube або MP4 і користуйтесь синхронним стартом і паузою.',
  },
  {
    tab: 'mood',
    icon: Sparkles,
    title: '04. Банка настрою',
    subtitle: 'Скляна банка з емоціями та нотатками',
    howTo:
      'Обери стан і додай короткий коментар — у банці зʼявиться кольоровий камінчик. Перемикай фільтр між своєю, друга та спільною банкою.',
  },
  {
    tab: 'sleep',
    icon: Moon,
    title: '05. Трекер сну',
    subtitle: 'Скільки спали, коли лягли й прокинулись',
    howTo:
      'Застосунок помічає довгі паузи активності телефону й пропонує зберегти сон автоматично. Також є кнопка «Я лягаю спати / Я прокинувся» та 7-денний графік для обох.',
  },
  {
    tab: 'home',
    icon: Palette,
    title: '06. Персональний фон і палітра',
    subtitle: 'Інтерфейс сам підлаштовується під твоє фото',
    howTo:
      'Натисни кнопку «Фон» у верхньому куті: обери готові шпалери або завантаж своє фото з галереї. Кольори та світла/темна тема підберуться автоматично.',
  },
];

function getPrefilledInviteFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const r = params.get('invite') || params.get('room');
    if (r && r.toUpperCase() !== 'PORUCH') return r.toUpperCase();
  } catch {
    // ignore
  }
  return '';
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  open,
  initialMode = 'full',
  lang,
  onSetLang,
  roomId,
  me,
  onPaired,
  onUpdateMe,
  onUploadWallpaper,
  onComplete,
}) => {
  const prefilledCode = getPrefilledInviteFromUrl();

  const [step, setStep] = useState<number>(initialMode === 'tour' ? 4 : 0);
  const [tourIndex, setTourIndex] = useState(0);

  // Pair flow mode
  const [pairMode, setPairMode] = useState<'create' | 'join'>(
    initialMode === 'join' || prefilledCode ? 'join' : 'create'
  );
  const [joinCode, setJoinCode] = useState(prefilledCode);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairError, setPairError] = useState<string | null>(null);
  const [copiedWhat, setCopiedWhat] = useState<'code' | 'link' | null>(null);

  const [name, setName] = useState(me.name === 'Софія' && initialMode === 'full' ? '' : me.name || '');
  const [city, setCity] = useState(me.city || '');
  const [timezone, setTimezone] = useState(me.timezone || 'Europe/Kyiv');
  const [birthday, setBirthday] = useState(me.birthday || '');
  const [gender, setGender] = useState<MemberGender>(me.gender || 'female');

  const [petKind, setPetKind] = useState<PetKind>(me.petKind || 'shiba');
  const [petName, setPetName] = useState(me.petName || PET_ASSETS[me.petKind || 'shiba'].defaultName);

  const [userAvatar, setUserAvatar] = useState<string | null>(me.userAvatarUrl || null);
  const [petAvatar, setPetAvatar] = useState<string | null>(me.petAvatarUrl || null);
  const [uploading, setUploading] = useState<'user' | 'pet' | 'bg' | null>(null);

  if (!open) return null;

  const displayCode = createdCode || roomId;
  const inviteUrl = `${window.location.origin}/?invite=${encodeURIComponent(displayCode)}`;

  const copyText = (value: string, what: 'code' | 'link') => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedWhat(what);
    window.setTimeout(() => setCopiedWhat(null), 1800);
  };

  const handleStep0Submit = async () => {
    setPairError(null);
    const cleanName = name.trim() || 'Учасник';
    const cleanCity = city.trim() || 'Київ';

    setPairingBusy(true);
    try {
      if (pairMode === 'create') {
        const res = await fetch('/api/rooms/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            city: cleanCity,
            timezone,
            birthday,
            gender,
            petName: petName.trim() || PET_ASSETS[petKind].defaultName,
            petKind,
          }),
        });
        if (!res.ok) throw new Error('Не вдалося створити код запрошення. Перевірте інтернет.');
        const data = (await res.json()) as { roomId: string; memberId: MemberId; state: RoomState };
        setCreatedCode(data.roomId);
        onPaired(data.roomId, data.memberId, data.state);
        setStep(1);
      } else {
        if (!joinCode.trim()) {
          setPairError('Введіть код, який вам надіслав друг.');
          setPairingBusy(false);
          return;
        }
        const res = await fetch('/api/rooms/join', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: joinCode.trim().toUpperCase(),
            name: cleanName,
            city: cleanCity,
            timezone,
            birthday,
            gender,
            petName: petName.trim() || PET_ASSETS[petKind].defaultName,
            petKind,
          }),
        });
        const data = (await res.json()) as { roomId?: string; memberId?: MemberId; state?: RoomState; error?: string };
        if (!res.ok || !data.roomId) {
          throw new Error(data.error || 'Кімнату з таким кодом не знайдено.');
        }
        onPaired(data.roomId, 'b', data.state);
        setStep(1);
      }
    } catch (err) {
      setPairError(err instanceof Error ? err.message : 'Помилка зʼєднання з сервером.');
    } finally {
      setPairingBusy(false);
    }
  };

  const handleSavePetAndNext = () => {
    onUpdateMe({
      petKind,
      petName: petName.trim() || PET_ASSETS[petKind].defaultName,
    });
    setStep(2);
  };

  const handleAvatarUpload = async (file: File, target: 'user' | 'pet') => {
    setUploading(target);
    try {
      const dataUrl = await compressImageFile(file, 320, 0.80);
      if (target === 'user') {
        setUserAvatar(dataUrl);
        onUpdateMe({ userAvatarUrl: dataUrl });
      } else {
        setPetAvatar(dataUrl);
        onUpdateMe({ petAvatarUrl: dataUrl });
      }
    } finally {
      setUploading(null);
    }
  };

  const stepLabels = ['Профіль і код', 'Тваринка', 'Аватари', 'Код друга', 'Інструктаж'];
  const currentTour = TOUR_SLIDES[tourIndex];
  const TourIcon = currentTour.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/50 backdrop-blur-md">
      <div
        className="surface-strong relative flex w-full max-w-[600px] max-h-[92vh] flex-col rounded-3xl overflow-hidden shadow-2xl"
        style={{ border: '1px solid var(--app-border-strong)' }}
      >
        {/* Header & Progress */}
        <div className="px-5 pt-5 pb-3 sm:px-7" style={{ borderBottom: '1px solid var(--app-border)' }}>
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="font-display text-lg font-extrabold tracking-tight">Poruch</div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[var(--app-ink-muted)] tabular-nums">
                Крок {step + 1} з 5
              </span>
              <button
                type="button"
                onClick={() => onComplete('home')}
                className="text-xs text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer"
              >
                {tr(lang, 'skipBtn')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {stepLabels.map((lbl, idx) => (
              <div key={lbl} className="space-y-1">
                <div
                  className="h-1.5 rounded-full transition-colors"
                  style={{
                    backgroundColor: idx <= step ? 'var(--app-accent)' : 'var(--app-surface-muted)',
                  }}
                />
                <div
                  className="text-[10px] font-medium truncate"
                  style={{ color: idx === step ? 'var(--app-ink)' : 'var(--app-ink-muted)' }}
                >
                  {lbl}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="soft-scroll flex-1 overflow-y-auto px-5 py-6 sm:px-7">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">{tr(lang, 'welcomeTitle')}</h2>
                <p className="mt-1 text-sm text-[var(--app-ink-muted)]">
                  {pairMode === 'create' ? tr(lang, 'welcomeSub') : tr(lang, 'joinSub')}
                </p>
              </div>

              {/* Language selector (4 languages) */}
              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--app-ink-muted)]">{tr(lang, 'chooseLang')}</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const active = lang === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => onSetLang(opt.code)}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--app-accent)' : 'var(--app-surface-muted)',
                          color: active ? 'var(--app-accent-ink)' : 'var(--app-ink)',
                          border: active ? '1px solid var(--app-accent)' : '1px solid var(--app-border)',
                        }}
                      >
                        <span>{opt.flag}</span>
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Create vs Join Toggle */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl p-1.5" style={{ backgroundColor: 'var(--app-surface-muted)' }}>
                <button
                  type="button"
                  onClick={() => {
                    setPairMode('create');
                    setPairError(null);
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: pairMode === 'create' ? 'var(--app-accent)' : 'transparent',
                    color: pairMode === 'create' ? 'var(--app-accent-ink)' : 'var(--app-ink-muted)',
                  }}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {tr(lang, 'createPair')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPairMode('join');
                    setPairError(null);
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: pairMode === 'join' ? 'var(--app-accent)' : 'transparent',
                    color: pairMode === 'join' ? 'var(--app-accent-ink)' : 'var(--app-ink-muted)',
                  }}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {tr(lang, 'joinPair')}
                </button>
              </div>

              {pairMode === 'join' && (
                <label className="block">
                  <span className="text-xs font-medium text-[var(--app-ink-muted)]">{tr(lang, 'friendCodeLabel')}</span>
                  <input
                    type="text"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    maxLength={16}
                    placeholder="KAV-742"
                    className="mt-1.5 w-full min-h-[50px] rounded-2xl px-4 text-center font-mono-num text-lg font-bold tracking-widest uppercase outline-none"
                    style={{
                      backgroundColor: 'var(--app-surface-muted)',
                      border: '1.5px solid var(--app-accent)',
                      color: 'var(--app-ink)',
                    }}
                  />
                </label>
              )}

              {/* Gender selector (Girl / Boy) */}
              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--app-ink-muted)]">{tr(lang, 'chooseGender')}</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['female', 'male'] as MemberGender[]).map((g) => {
                    const active = gender === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGender(g)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                          color: 'var(--app-ink)',
                          border: active ? '2px solid var(--app-accent)' : '1px solid var(--app-border)',
                        }}
                      >
                        <span className="text-base">{g === 'female' ? '👧' : '👦'}</span>
                        <span>{getGenderLabel(g, lang)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[var(--app-ink-muted)]">{tr(lang, 'nameLabel')}</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={28}
                  placeholder={gender === 'male' ? 'Максим' : 'Софія'}
                  className="mt-1.5 w-full min-h-[46px] rounded-2xl px-4 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--app-surface-muted)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--app-ink-muted)]">{tr(lang, 'cityLabel')}</span>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    maxLength={40}
                    placeholder="Київ"
                    className="mt-1.5 w-full min-h-[44px] rounded-2xl px-4 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--app-surface-muted)',
                      border: '1px solid var(--app-border)',
                      color: 'var(--app-ink)',
                    }}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[var(--app-ink-muted)]">{tr(lang, 'tzLabel')}</span>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-2xl px-3 text-sm outline-none cursor-pointer"
                    style={{
                      backgroundColor: 'var(--app-surface-muted)',
                      border: '1px solid var(--app-border)',
                      color: 'var(--app-ink)',
                    }}
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>{tz.label}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[var(--app-ink-muted)]">{tr(lang, 'bdayLabel')}</span>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-2xl px-4 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--app-surface-muted)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                />
                <span className="mt-1 block text-[11px] text-[var(--app-ink-muted)]">
                  {tr(lang, 'bdayHint')}
                </span>
              </label>

              {pairError && (
                <div className="rounded-xl px-3.5 py-2.5 text-xs font-medium text-rose-500" style={{ backgroundColor: 'rgba(244,63,94,0.10)' }}>
                  {pairError}
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">Як звати твою тваринку?</h2>
                <p className="mt-1 text-sm text-[var(--app-ink-muted)]">
                  Вона показуватиме твій статус («вільна», «в школі», «спить») і реагуватиме на емоції друга.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {(Object.keys(PET_ASSETS) as PetKind[]).map((kind) => {
                  const asset = PET_ASSETS[kind];
                  const active = petKind === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => {
                        setPetKind(kind);
                        if (!petName || petName === PET_ASSETS.shiba.defaultName || petName === PET_ASSETS.cat.defaultName) {
                          setPetName(asset.defaultName);
                        }
                      }}
                      className="flex flex-col items-center gap-2.5 rounded-2xl p-3 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                        border: active ? '2px solid var(--app-accent)' : '1px solid transparent',
                      }}
                    >
                      <div className="h-24 w-24 overflow-hidden rounded-2xl">
                        <img
                          src={asset.image}
                          alt={asset.label}
                          className={`h-full w-full object-cover ${asset.cropClass}`}
                        />
                      </div>
                      <div className="text-center">
                        <div className="text-sm font-semibold">{asset.label}</div>
                        <div className="text-[11px] text-[var(--app-ink-muted)]">{asset.hint}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[var(--app-ink-muted)]">Імʼя твоєї тваринки</span>
                <input
                  value={petName}
                  onChange={(e) => setPetName(e.target.value)}
                  maxLength={24}
                  placeholder="Наприклад, Морі або Луна"
                  className="mt-1.5 w-full min-h-[46px] rounded-2xl px-4 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--app-surface-muted)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                />
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">Персональні фото з галереї</h2>
                <p className="mt-1 text-sm text-[var(--app-ink-muted)]">
                  Завантаж свою аватарку, власне фото для тваринки та (за бажанням) фон застосунку.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label
                  className="flex flex-col items-center gap-3 rounded-2xl p-4 cursor-pointer text-center"
                  style={{
                    backgroundColor: 'var(--app-surface-muted)',
                    border: '1px dashed var(--app-border-strong)',
                  }}
                >
                  <div
                    className="relative h-24 w-24 overflow-hidden rounded-full flex items-center justify-center"
                    style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
                  >
                    {userAvatar ? (
                      <img src={userAvatar} alt="Моя аватарка" className="h-full w-full object-cover" />
                    ) : (
                      <User className="h-9 w-9 text-[var(--app-ink-muted)]" />
                    )}
                    <span
                      className="absolute bottom-1 right-1 flex h-7 w-7 items-center justify-center rounded-full"
                      style={{ backgroundColor: 'var(--app-accent)', color: 'var(--app-accent-ink)' }}
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold">
                      {uploading === 'user' ? 'Завантаження...' : 'Моя аватарка'}
                    </div>
                    <div className="text-[11px] text-[var(--app-ink-muted)]">Обрати з галереї</div>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleAvatarUpload(f, 'user');
                    }}
                  />
                </label>

                <label
                  className="flex flex-col items-center gap-3 rounded-2xl p-4 cursor-pointer text-center"
                  style={{
                    backgroundColor: 'var(--app-surface-muted)',
                    border: '1px dashed var(--app-border-strong)',
                  }}
                >
                  <div
                    className="relative h-24 w-24 overflow-hidden rounded-2xl flex items-center justify-center"
                    style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
                  >
                    <img
                      src={petAvatar || PET_ASSETS[petKind].image}
                      alt="Аватар тваринки"
                      className={`h-full w-full object-cover ${petAvatar ? '' : PET_ASSETS[petKind].cropClass}`}
                    />
                    <span
                      className="absolute bottom-1 right-1 flex h-7 w-7 items-center justify-center rounded-full"
                      style={{ backgroundColor: 'var(--app-accent)', color: 'var(--app-accent-ink)' }}
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold">
                      {uploading === 'pet' ? 'Завантаження...' : `Фото для ${petName || 'тваринки'}`}
                    </div>
                    <div className="text-[11px] text-[var(--app-ink-muted)]">Своє фото або готове</div>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleAvatarUpload(f, 'pet');
                    }}
                  />
                </label>
              </div>

              <label
                className="flex items-center justify-between gap-3 rounded-2xl p-3.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--app-accent-soft)',
                  border: '1px solid var(--app-border)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: 'var(--app-surface-strong)' }}
                  >
                    <ImagePlus className="h-5 w-5" style={{ color: 'var(--app-accent)' }} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">
                      Встановити свій фон з галереї (необовʼязково)
                    </div>
                    <div className="text-[11px] text-[var(--app-ink-muted)]">
                      Кольорова гама застосунку одразу підлаштується під фото
                    </div>
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadWallpaper(f);
                  }}
                />
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5 text-center">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  {pairMode === 'create' ? 'Твій код для друга готовий' : 'Ти приєднався(-лась) до пари!'}
                </h2>
                <p className="mt-1 text-sm text-[var(--app-ink-muted)]">
                  {pairMode === 'create'
                    ? 'Передай цей код або посилання другу. Коли він встановить застосунок і введе код — ви одразу бачитимете одне одного.'
                    : 'Тепер ви підключені до однієї кімнати: видно статуси, тваринок, чат, банку настрою та сон одне одного.'}
                </p>
              </div>

              <div
                className="mx-auto max-w-sm rounded-3xl p-6 space-y-4"
                style={{
                  backgroundColor: 'var(--app-surface-muted)',
                  border: '1.5px solid var(--app-accent)',
                }}
              >
                <div className="text-xs font-medium text-[var(--app-ink-muted)]">Код спільної кімнати</div>
                <div className="font-mono-num text-4xl font-bold tracking-[0.18em]">
                  {displayCode}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(displayCode, 'code')}
                    className="btn-accent inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold cursor-pointer"
                  >
                    {copiedWhat === 'code' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedWhat === 'code' ? 'Скопійовано' : 'Копіювати код'}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(inviteUrl, 'link')}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--app-surface-strong)',
                      border: '1px solid var(--app-border)',
                    }}
                  >
                    {copiedWhat === 'link' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedWhat === 'link' ? 'Готово' : 'Посилання'}
                  </button>
                </div>
              </div>

              <p className="text-xs text-[var(--app-ink-muted)]">
                Якщо друг відкриє скопійоване посилання — код підставиться автоматично. Цей код завжди видно на головному екрані та у вкладці «Ідеї».
              </p>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">Короткий інструктаж</h2>
                <p className="mt-1 text-sm text-[var(--app-ink-muted)]">
                  Огляд усіх розділів: де що шукати та як усе працює ({tourIndex + 1} / {TOUR_SLIDES.length}).
                </p>
              </div>

              <div
                className="rounded-3xl p-5 sm:p-6 space-y-3"
                style={{
                  backgroundColor: 'var(--app-surface-muted)',
                  border: '1px solid var(--app-border)',
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: 'var(--app-accent)', color: 'var(--app-accent-ink)' }}
                  >
                    <TourIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold tracking-tight">{currentTour.title}</h3>
                    <div className="text-xs text-[var(--app-ink-muted)]">{currentTour.subtitle}</div>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-[var(--app-ink)]">{currentTour.howTo}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TOUR_SLIDES.map((slide, idx) => {
                  const Icon = slide.icon;
                  const active = idx === tourIndex;
                  return (
                    <button
                      key={slide.title}
                      type="button"
                      onClick={() => setTourIndex(idx)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-medium cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                        border: active ? '1px solid var(--app-accent)' : '1px solid transparent',
                        color: active ? 'var(--app-ink)' : 'var(--app-ink-muted)',
                      }}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: active ? 'var(--app-accent)' : undefined }} />
                      <span className="truncate">{slide.title.replace(/^\d+\.\s*/, '')}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 text-xs text-[var(--app-ink-muted)]">
                <HeartHandshake className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent)' }} />
                <span>Код для друга, аватари й цей інструктаж завжди доступні у вкладці «Ідеї».</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-4 sm:px-7"
          style={{ borderTop: '1px solid var(--app-border)', backgroundColor: 'var(--app-surface)' }}
        >
          <button
            type="button"
            disabled={step === 0 || (initialMode === 'tour' && step === 4 && tourIndex === 0)}
            onClick={() => {
              if (step === 4 && tourIndex > 0) setTourIndex((i) => i - 1);
              else setStep((s) => Math.max(0, s - 1));
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold disabled:opacity-35 cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)' }}
          >
            <ArrowLeft className="h-4 w-4" />
            {tr(lang, 'backBtn')}
          </button>

          {step === 0 && (
            <button
              type="button"
              disabled={pairingBusy}
              onClick={handleStep0Submit}
              className="btn-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {pairingBusy ? '...' : tr(lang, 'nextBtn')}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
          {step === 1 && (
            <button
              type="button"
              onClick={handleSavePetAndNext}
              className="btn-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-xs font-semibold cursor-pointer"
            >
              {tr(lang, 'nextBtn')}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
          {step === 2 && (
            <button
              type="button"
              onClick={() => setStep(3)}
              className="btn-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-xs font-semibold cursor-pointer"
            >
              Показати мій код
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
          {step === 3 && (
            <button
              type="button"
              onClick={() => setStep(4)}
              className="btn-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-xs font-semibold cursor-pointer"
            >
              До інструктажу
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
          {step === 4 && (
            <button
              type="button"
              onClick={() => {
                if (tourIndex < TOUR_SLIDES.length - 1) setTourIndex((i) => i + 1);
                else onComplete('home');
              }}
              className="btn-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-xs font-semibold cursor-pointer"
            >
              {tourIndex < TOUR_SLIDES.length - 1 ? (
                <>
                  Наступна функція
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Почати користуватися
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
