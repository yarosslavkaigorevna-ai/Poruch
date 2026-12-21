import React, { useState } from 'react';
import { Bell, BookOpen, Camera, Check, Copy, Download, Heart, Plus, Trash2, User } from 'lucide-react';
import { BUCKET_CATEGORIES, COMMON_TIMEZONES, PET_ASSETS } from '../constants';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  getNotificationPermissionState,
  getNotificationsPref,
  requestPoruchNotificationPermission,
  sendPoruchNotification,
  setNotificationsPref,
} from '../lib/notifications';
import { compressImageFile } from '../lib/themeEngine';
import { getGenderLabel, LANGUAGE_OPTIONS, tr } from '../lib/i18n';
import type { AppLanguage, BucketCategory, BucketItem, MemberGender, MemberProfile, PetKind, WishlistItem } from '../types';
import { GiftWishlistPanel } from './GiftWishlistPanel';

interface BucketAndSettingsProps {
  lang: AppLanguage;
  onSetLang: (lang: AppLanguage) => void;
  roomId: string;
  me: MemberProfile;
  friend: MemberProfile;
  distanceKm: number;
  startedAt: string;
  bucketList: BucketItem[];
  wishlist: WishlistItem[];
  initialWishlistView?: 'mine' | 'friend';
  onAddWishlist: (title: string, note: string, link: string) => void;
  onToggleReserveWishlist: (id: string) => void;
  onDeleteWishlist: (id: string) => void;
  onSwitchRoom?: (roomId: string) => void;
  onUpdateMe: (patch: Partial<Omit<MemberProfile, 'id' | 'online'>>) => void;
  onUpdateRoomMeta: (distanceKm?: number, startedAt?: string) => void;
  onAddBucket: (title: string, category: BucketCategory) => void;
  onToggleBucket: (id: string) => void;
  onDeleteBucket: (id: string) => void;
  onOpenOnboarding: () => void;
  onOpenTour: () => void;
}

export const BucketAndSettings: React.FC<BucketAndSettingsProps> = ({
  lang,
  onSetLang,
  roomId,
  me,
  friend,
  distanceKm,
  startedAt,
  bucketList,
  wishlist,
  initialWishlistView = 'mine',
  onAddWishlist,
  onToggleReserveWishlist,
  onDeleteWishlist,
  onUpdateMe,
  onUpdateRoomMeta,
  onAddBucket,
  onToggleBucket,
  onDeleteBucket,
  onOpenOnboarding,
  onOpenTour,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(
    () => getNotificationsPref() && getNotificationPermissionState() === 'granted'
  );
  const [notifStatusMsg, setNotifStatusMsg] = useState<string | null>(null);

  const handleEnableNotifications = async () => {
    setNotifStatusMsg(null);
    if (notifEnabled) {
      setNotificationsPref(false);
      setNotifEnabled(false);
      setNotifStatusMsg('Сповіщення вимкнено.');
      return;
    }
    const perm = await requestPoruchNotificationPermission();
    if (perm === 'granted') {
      setNotificationsPref(true);
      setNotifEnabled(true);
      setNotifStatusMsg('Увімкнено! Тепер повідомлення приходитимуть зі значком сердечка.');
    } else if (perm === 'denied') {
      setNotifStatusMsg('Дозвіл заблоковано в налаштуваннях браузера/телефону.');
    } else {
      setNotifStatusMsg('Цей браузер не підтримує сповіщення.');
    }
  };

  const handleTestNotification = async () => {
    setNotifStatusMsg(null);
    const perm = await requestPoruchNotificationPermission();
    if (perm !== 'granted') {
      setNotifStatusMsg('Спочатку дозвольте сповіщення для Poruch.');
      return;
    }
    setNotifEnabled(true);
    const ok = await sendPoruchNotification({
      title: `${friend.name} · Poruch`,
      body: 'Тестове повідомлення — перевір значок сердечка у верхньому рядку!',
      tag: 'poruch-test-heart',
    });
    setNotifStatusMsg(
      ok
        ? 'Надіслано! Подивись у верхній рядок сповіщень.'
        : 'Не вдалося показати сповіщення в цьому вікні.'
    );
  };

  const [bucketTitle, setBucketTitle] = useState('');
  const [bucketCat, setBucketCat] = useState<BucketCategory>('movie');
  const [copied, setCopied] = useState(false);

  const [nameDraft, setNameDraft] = useState(me.name);
  const [petNameDraft, setPetNameDraft] = useState(me.petName);
  const [cityDraft, setCityDraft] = useState(me.city);
  const [birthdayDraft, setBirthdayDraft] = useState(me.birthday || '');
  const [genderDraft, setGenderDraft] = useState<MemberGender>(me.gender || 'female');
  const [distDraft, setDistDraft] = useState(String(distanceKm));
  const [startDraft, setStartDraft] = useState(startedAt);

  const handleCopyCode = () => {
    const shareUrl = `${window.location.origin}/?invite=${encodeURIComponent(roomId)}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateMe({
      name: nameDraft.trim() || me.name,
      petName: petNameDraft.trim() || me.petName,
      city: cityDraft.trim() || me.city,
      birthday: birthdayDraft,
      gender: genderDraft,
    });
    const dist = Number(distDraft);
    if (Number.isFinite(dist) && dist >= 0) {
      onUpdateRoomMeta(dist, startDraft);
    }
  };

  const handleAddBucket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bucketTitle.trim()) return;
    onAddBucket(bucketTitle, bucketCat);
    setBucketTitle('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left column: Gift Wishlist + Shared Bucket List */}
      <div className="lg:col-span-7 space-y-5">
        <GiftWishlistPanel
          key={initialWishlistView}
          me={me}
          friend={friend}
          wishlist={wishlist}
          initialView={initialWishlistView}
          onAdd={onAddWishlist}
          onToggleReserve={onToggleReserveWishlist}
          onDelete={onDeleteWishlist}
        />

      <section className="surface-panel rounded-3xl p-4 sm:p-6">
        <div className="mb-4">
          <h2 className="font-display text-xl font-bold tracking-tight">Список ідей на двох</h2>
          <p className="mt-0.5 text-xs text-[var(--app-ink-muted)] tabular-nums">
            Фільми, пісні та плани · виконано {bucketList.filter((b) => b.done).length} з {bucketList.length}
          </p>
        </div>

        <form onSubmit={handleAddBucket} className="mb-4 flex flex-col sm:flex-row gap-2">
          <select
            value={bucketCat}
            onChange={(e) => setBucketCat(e.target.value as BucketCategory)}
            aria-label="Категорія ідеї"
            className="min-h-[42px] rounded-xl px-3 text-xs outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--app-surface-muted)',
              border: '1px solid var(--app-border)',
              color: 'var(--app-ink)',
            }}
          >
            {Object.entries(BUCKET_CATEGORIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.emoji} {v.label}
              </option>
            ))}
          </select>
          <input
            value={bucketTitle}
            onChange={(e) => setBucketTitle(e.target.value)}
            maxLength={120}
            placeholder="Що подивимось або зробимо разом?"
            className="min-w-0 flex-1 min-h-[42px] rounded-xl px-3.5 text-sm outline-none"
            style={{
              backgroundColor: 'var(--app-surface-muted)',
              border: '1px solid var(--app-border)',
              color: 'var(--app-ink)',
            }}
          />
          <button
            type="submit"
            className="btn-accent inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Додати
          </button>
        </form>

        <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
          {bucketList.map((item) => {
            const cat = BUCKET_CATEGORIES[item.category] || BUCKET_CATEGORIES.plan;
            return (
              <div key={item.id} className="flex items-center justify-between gap-3 py-3" style={{ borderColor: 'var(--app-border)' }}>
                <button
                  type="button"
                  onClick={() => onToggleBucket(item.id)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors"
                    style={{
                      backgroundColor: item.done ? 'var(--app-accent)' : 'var(--app-surface-muted)',
                      border: '1px solid var(--app-border)',
                      color: item.done ? 'var(--app-accent-ink)' : 'transparent',
                    }}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className={`text-sm ${item.done ? 'line-through opacity-55' : ''}`}>
                      {cat.emoji} {item.title}
                    </div>
                    <div className="text-[11px] text-[var(--app-ink-muted)]">
                      {cat.label} · додав(-ла) {item.addedBy === me.id ? me.name : friend.name}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBucket(item.id)}
                  aria-label="Видалити ідею"
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
      </div>

      {/* Profile, Companion & Room Sync Settings */}
      <section className="lg:col-span-5 surface-panel rounded-3xl p-4 sm:p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">Профіль і кімната</h2>
          <p className="mt-0.5 text-xs text-[var(--app-ink-muted)]">
            Відкрий посилання кімнати на другому телефоні або вкладці, щоб спілкуватись наживо
          </p>
        </div>

        {/* Pair room code share */}
        <div>
          <div className="mb-2 text-xs font-medium text-[var(--app-ink-muted)]">Код вашої пари</div>
          <div className="flex gap-2">
            <div
              className="min-w-0 flex-1 min-h-[40px] flex items-center rounded-xl px-3 font-mono-num text-sm uppercase tracking-wider"
              style={{
                backgroundColor: 'var(--app-surface-muted)',
                border: '1px solid var(--app-border)',
                color: 'var(--app-ink)',
              }}
            >
              {roomId}
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="btn-accent min-h-[40px] px-3.5 flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              title="Скопіювати посилання кімнати"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Скопійовано' : 'Посилання'}
            </button>
          </div>
        </div>

        {/* Custom avatars from gallery */}
        <div>
          <div className="mb-2 text-xs font-medium text-[var(--app-ink-muted)]">Аватари з галереї</div>
          <div className="grid grid-cols-2 gap-2.5">
            <label
              className="flex items-center gap-2.5 rounded-2xl p-2.5 cursor-pointer"
              style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px dashed var(--app-border-strong)' }}
            >
              <div
                className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full flex items-center justify-center"
                style={{ backgroundColor: 'var(--app-surface-strong)' }}
              >
                {me.userAvatarUrl ? (
                  <img src={me.userAvatarUrl} alt={me.name} className="h-full w-full object-cover" />
                ) : (
                  <User className="h-5 w-5 text-[var(--app-ink-muted)]" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">Моя аватарка</div>
                <div className="inline-flex items-center gap-1 text-[10px] text-[var(--app-ink-muted)]">
                  <Camera className="h-2.5 w-2.5" /> Обрати фото
                </div>
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const dataUrl = await compressImageFile(f, 320, 0.80);
                  onUpdateMe({ userAvatarUrl: dataUrl });
                }}
              />
            </label>

            <label
              className="flex items-center gap-2.5 rounded-2xl p-2.5 cursor-pointer"
              style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px dashed var(--app-border-strong)' }}
            >
              <div
                className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--app-surface-strong)' }}
              >
                <img
                  src={me.petAvatarUrl || PET_ASSETS[me.petKind].image}
                  alt={me.petName}
                  className={`h-full w-full object-cover ${me.petAvatarUrl ? '' : PET_ASSETS[me.petKind].cropClass}`}
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">Фото {me.petName}</div>
                <div className="inline-flex items-center gap-1 text-[10px] text-[var(--app-ink-muted)]">
                  <Camera className="h-2.5 w-2.5" /> Своє фото
                </div>
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const dataUrl = await compressImageFile(f, 320, 0.80);
                  onUpdateMe({ petAvatarUrl: dataUrl });
                }}
              />
            </label>
          </div>
        </div>

        {/* Companion picker */}
        <div>
          <div className="mb-2 text-xs font-medium text-[var(--app-ink-muted)]">Базовий вид тваринки</div>
          <div className="grid grid-cols-2 gap-2.5">
            {(Object.keys(PET_ASSETS) as PetKind[]).map((kind) => {
              const asset = PET_ASSETS[kind];
              const active = me.petKind === kind && !me.petAvatarUrl;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => onUpdateMe({ petKind: kind, petAvatarUrl: null })}
                  className="flex items-center gap-2.5 rounded-2xl p-2 text-left cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                    border: active ? '1.5px solid var(--app-accent)' : '1px solid transparent',
                  }}
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl">
                    <img src={asset.image} alt={asset.label} className={`h-full w-full object-cover ${asset.cropClass}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{asset.label}</div>
                    <div className="text-[10px] text-[var(--app-ink-muted)] truncate">{asset.hint}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Profile form */}
        <form onSubmit={handleSaveProfile} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-[var(--app-ink-muted)]">
              Моє імʼя
              <input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="mt-1 w-full min-h-[38px] rounded-xl px-3 text-sm outline-none"
                style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
              />
            </label>
            <label className="text-[11px] text-[var(--app-ink-muted)]">
              Імʼя тваринки
              <input
                value={petNameDraft}
                onChange={(e) => setPetNameDraft(e.target.value)}
                className="mt-1 w-full min-h-[38px] rounded-xl px-3 text-sm outline-none"
                style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-[var(--app-ink-muted)]">
              Місто
              <input
                value={cityDraft}
                onChange={(e) => setCityDraft(e.target.value)}
                className="mt-1 w-full min-h-[38px] rounded-xl px-3 text-sm outline-none"
                style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
              />
            </label>
            <label className="text-[11px] text-[var(--app-ink-muted)]">
              Часовий пояс
              <select
                value={me.timezone}
                onChange={(e) => onUpdateMe({ timezone: e.target.value })}
                className="mt-1 w-full min-h-[38px] rounded-xl px-2 text-xs outline-none"
                style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>{tz.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-[var(--app-ink-muted)]">
              Відстань (км)
              <input
                type="number"
                min={0}
                value={distDraft}
                onChange={(e) => setDistDraft(e.target.value)}
                className="mt-1 w-full min-h-[38px] rounded-xl px-3 text-sm tabular-nums outline-none"
                style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
              />
            </label>
            <label className="text-[11px] text-[var(--app-ink-muted)]">
              Разом з дати
              <input
                type="date"
                value={startDraft}
                onChange={(e) => setStartDraft(e.target.value)}
                className="mt-1 w-full min-h-[38px] rounded-xl px-2.5 text-xs outline-none"
                style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
              />
            </label>
          </div>

          <label className="block text-[11px] text-[var(--app-ink-muted)]">
            {tr(lang, 'bdayLabel')}
            <input
              type="date"
              value={birthdayDraft}
              onChange={(e) => setBirthdayDraft(e.target.value)}
              className="mt-1 w-full min-h-[38px] rounded-xl px-2.5 text-xs outline-none"
              style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
            />
          </label>

          {/* Gender switcher */}
          <div>
            <div className="mb-1 text-[11px] text-[var(--app-ink-muted)]">{tr(lang, 'genderLabel')}</div>
            <div className="grid grid-cols-2 gap-2">
              {(['female', 'male'] as MemberGender[]).map((g) => {
                const active = genderDraft === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      setGenderDraft(g);
                      onUpdateMe({ gender: g });
                    }}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                      border: active ? '1.5px solid var(--app-accent)' : '1px solid var(--app-border)',
                      color: 'var(--app-ink)',
                    }}
                  >
                    <span>{g === 'female' ? '👧' : '👦'}</span>
                    {getGenderLabel(g, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Language switcher (4 languages) */}
          <div>
            <div className="mb-1 text-[11px] text-[var(--app-ink-muted)]">{tr(lang, 'appLangLabel')}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onSetLang(opt.code)}
                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--app-accent)' : 'var(--app-surface-muted)',
                      color: active ? 'var(--app-accent-ink)' : 'var(--app-ink)',
                      border: active ? '1px solid var(--app-accent)' : '1px solid var(--app-border)',
                    }}
                  >
                    <span>{opt.flag}</span>
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button type="submit" className="btn-accent w-full min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer">
            {tr(lang, 'saveChanges')}
          </button>
        </form>

        {/* Heart status-bar notifications control */}
        <div className="pt-3 space-y-2.5" style={{ borderTop: '1px solid var(--app-border)' }}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Bell className="h-3.5 w-3.5" style={{ color: 'var(--app-accent)' }} />
              Сповіщення зі значком сердечка
            </div>
            {/* Mini status-bar preview showing the exact white heart icon */}
            <div
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-mono-num"
              style={{ backgroundColor: '#1f2328', color: '#ffffff' }}
              title="Так виглядає значок у верхньому рядку телефону"
            >
              <span>12:45</span>
              <Heart className="h-3 w-3 fill-white text-white" />
            </div>
          </div>
          <p className="text-[11px] text-[var(--app-ink-muted)] leading-relaxed">
            Коли приходить повідомлення або емодзі від {friend.name}, у рядку сповіщень зверху на телефоні зʼявляється біле сердечко Poruch.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="min-h-[38px] rounded-xl px-3 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: notifEnabled ? 'var(--app-accent-soft)' : 'var(--app-accent)',
                color: notifEnabled ? 'var(--app-ink)' : 'var(--app-accent-ink)',
                border: notifEnabled ? '1px solid var(--app-accent)' : '1px solid transparent',
              }}
            >
              {notifEnabled ? 'Вимкнути' : 'Увімкнути'}
            </button>
            <button
              type="button"
              onClick={handleTestNotification}
              className="min-h-[38px] rounded-xl px-3 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--app-surface-muted)',
                border: '1px solid var(--app-border)',
                color: 'var(--app-ink)',
              }}
            >
              Тест ♥
            </button>
          </div>
          {notifStatusMsg && (
            <div className="text-[11px] text-[var(--app-ink-muted)]">{notifStatusMsg}</div>
          )}
        </div>

        {/* Replay Registration / Feature Tutorial */}
        <div className="grid grid-cols-2 gap-2 pt-3" style={{ borderTop: '1px solid var(--app-border)' }}>
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
          >
            <User className="h-3.5 w-3.5" />
            Реєстрація
          </button>
          <button
            type="button"
            onClick={onOpenTour}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Інструктаж
          </button>
        </div>

        {/* PWA Install Prompt */}
        {!isInstalled && (isInstallable || isIOS) && (
          <div className="pt-3" style={{ borderTop: '1px solid var(--app-border)' }}>
            {isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--app-surface-muted)',
                  border: '1px solid var(--app-border)',
                }}
              >
                <Download className="h-4 w-4" />
                Встановити Poruch на телефон
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--app-surface-muted)',
                  border: '1px solid var(--app-border)',
                }}
              >
                <Download className="h-4 w-4" />
                Додати на екран iPhone / iPad
              </button>
            )}
          </div>
        )}
      </section>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="surface-strong w-full max-w-sm rounded-3xl p-6">
            <h3 className="font-display text-lg font-bold">Встановити на iPhone / iPad</h3>
            <p className="mt-2 text-sm text-[var(--app-ink-muted)] leading-relaxed">
              1. Натисніть кнопку <strong>Поділитися</strong> у нижній панелі Safari.<br />
              2. Оберіть <strong>На екран «Домой»</strong>.
            </p>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="btn-accent mt-5 w-full min-h-[42px] rounded-xl text-sm font-semibold cursor-pointer"
            >
              Зрозуміло
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
