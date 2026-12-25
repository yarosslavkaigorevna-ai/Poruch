import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Check,
  CloudRain,
  Cookie,
  Copy,
  Headphones,
  Heart,
  Moon,
  Navigation,
  Pencil,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  formatClock,
  formatRelativeTime,
  NUDGE_OPTIONS,
  PET_ASSETS,
  PET_STATUS_VISUALS,
  STATUS_OPTIONS,
} from '../constants';
import { getLocalizedStatusShort } from '../lib/i18n';
import type { AppLanguage, AvailabilityStatus, MemberId, MemberProfile, NudgeKey, PetActionKey } from '../types';

interface PetStageCardProps {
  lang?: AppLanguage;
  roomId: string;
  me: MemberProfile;
  friend: MemberProfile;
  distanceKm: number;
  startedAt: string;
  lastNudge: { id: string; senderId: MemberId; key: NudgeKey; text: string } | null;
  autoPetStatus: boolean;
  schoolHoursEnabled: boolean;
  schoolStart: string;
  schoolEnd: string;
  onSetAutoPetStatus: (val: boolean) => void;
  onSetSchoolHoursEnabled: (val: boolean) => void;
  onSetSchoolHours: (start: string, end: string) => void;
  onUpdateMe: (patch: Partial<Omit<MemberProfile, 'id' | 'online'>>) => void;
  onInteractPet: (targetId: MemberId, action: PetActionKey) => void;
  onSendNudge: (key: NudgeKey, label: string, text: string) => void;
  onSendOffended?: (reason: string) => void;
  onOpenChat?: () => void;
  onOpenTheme: () => void;
  onOpenProfile: () => void;
}

function StatusAccessoryIcon({ status }: { status: AvailabilityStatus }) {
  if (status === 'school') return <BookOpen className="h-3.5 w-3.5" />;
  if (status === 'sleep') return <Moon className="h-3.5 w-3.5" />;
  if (status === 'commute') return <Navigation className="h-3.5 w-3.5" />;
  if (status === 'talk') return <Headphones className="h-3.5 w-3.5" />;
  if (status === 'offended') return <CloudRain className="h-3.5 w-3.5" />;
  return <Sun className="h-3.5 w-3.5" />;
}

export const PetStageCard: React.FC<PetStageCardProps> = ({
  lang = 'uk',
  roomId,
  me,
  friend,
  distanceKm,
  startedAt,
  lastNudge,
  autoPetStatus,
  schoolHoursEnabled,
  schoolStart,
  schoolEnd,
  onSetAutoPetStatus,
  onSetSchoolHoursEnabled,
  onSetSchoolHours,
  onUpdateMe,
  onInteractPet,
  onSendNudge,
  onSendOffended,
  onOpenChat,
  onOpenTheme,
  onOpenProfile,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(me.statusNote);
  const [offendedDraft, setOffendedDraft] = useState(me.offendedReason || '');
  const [offendedSavedFlash, setOffendedSavedFlash] = useState<string | null>(null);
  const [poppedMember, setPoppedMember] = useState<MemberId | null>(null);
  const [floatingEmoji, setFloatingEmoji] = useState<Record<MemberId, { id: string; emoji: string } | null>>({
    a: null,
    b: null,
  });
  const [showAutoConfig, setShowAutoConfig] = useState(false);
  const [activeToast, setActiveToast] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);

  const waitingForFriend =
    !friend.online && friend.name === 'Друг' && friend.statusNote === 'Ще не приєднався(-лась)';

  const handleCopyInvite = () => {
    const link = `${window.location.origin}/?invite=${encodeURIComponent(roomId)}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    setCodeCopied(true);
    window.setTimeout(() => setCodeCopied(false), 1800);
  };

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!editingNote) {
      setNoteDraft(me.statusNote);
    }
  }, [me.statusNote, editingNote]);

  useEffect(() => {
    setOffendedDraft(me.offendedReason || '');
  }, [me.offendedReason]);

  const triggerPetBurst = (targetId: MemberId, emoji: string) => {
    setPoppedMember(targetId);
    const burstId = String(Date.now());
    setFloatingEmoji((prev) => ({ ...prev, [targetId]: { id: burstId, emoji } }));
    window.setTimeout(() => setPoppedMember((cur) => (cur === targetId ? null : cur)), 650);
    window.setTimeout(() => {
      setFloatingEmoji((prev) => (prev[targetId]?.id === burstId ? { ...prev, [targetId]: null } : prev));
    }, 1700);
  };

  useEffect(() => {
    if (!lastNudge) return;
    const nudge = NUDGE_OPTIONS.find((n) => n.key === lastNudge.key);
    const targetPetId: MemberId = lastNudge.senderId === 'a' ? 'b' : 'a';
    triggerPetBurst(targetPetId, nudge?.emoji ?? '🤍');
    setActiveToast(
      `${nudge?.emoji ?? '🤍'} ${lastNudge.senderId === me.id ? 'Тваринка передала' : friend.name}: ${nudge?.label ?? lastNudge.text}`
    );
    const t = window.setTimeout(() => setActiveToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [lastNudge, me.id, friend.name]);

  const daysTogether = Math.max(
    1,
    Math.floor((Date.now() - new Date(startedAt).getTime()) / (24 * 3600 * 1000)) + 1
  );

  const saveNote = () => {
    onUpdateMe({ statusNote: noteDraft.trim() });
    setEditingNote(false);
  };

  const handleSaveAndSendOffended = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanReason = offendedDraft.trim();
    onUpdateMe({ status: 'offended', offendedReason: cleanReason });
    if (onSendOffended) {
      onSendOffended(cleanReason);
    } else {
      const label = getLocalizedStatusShort('offended', lang, me.gender);
      const msgText = cleanReason ? `🥺 ${label}. Причина: ${cleanReason}` : `🥺 ${label}`;
      onSendNudge('attention', label, msgText);
    }
    setOffendedSavedFlash(`Надіслано ${friend.name} у чат і сповіщення`);
    window.setTimeout(() => setOffendedSavedFlash(null), 3200);
  };

  const renderCompanion = (person: MemberProfile, isSelf: boolean) => {
    const asset = PET_ASSETS[person.petKind] || PET_ASSETS.shiba;
    const statusObj = STATUS_OPTIONS.find((s) => s.key === person.status) || STATUS_OPTIONS[0];
    const visual = PET_STATUS_VISUALS[person.status] || PET_STATUS_VISUALS.free;
    const isPopped = poppedMember === person.id;
    const burst = floatingEmoji[person.id];

    const affection = person.petAffection ?? 74;
    const energy = person.petEnergy ?? 78;

    const recentReaction =
      person.petReaction && nowMs - person.petReaction.at < 45 * 60 * 1000 ? person.petReaction : null;

    const bubbleText = recentReaction
      ? `${recentReaction.emoji} ${recentReaction.text}`
      : visual.bubble;

    return (
      <div
        className="flex flex-col justify-between gap-3.5 rounded-2xl p-4 transition-colors"
        style={{ backgroundColor: 'var(--app-surface-muted)' }}
      >
        {/* Top row: Portrait with dynamic state overlay + details */}
        <div className="flex items-start gap-3.5">
          <div className="relative shrink-0">
            <div
              className={`relative h-22 w-22 sm:h-26 sm:w-26 overflow-hidden rounded-2xl bg-[var(--app-bg)] ${
                isPopped ? 'animate-nudge-pop' : visual.moodClass
              }`}
              style={{
                border: `1.5px solid ${person.status === 'sleep' ? 'var(--app-border)' : visual.tint + '55'}`,
              }}
            >
              <img
                src={person.petAvatarUrl || asset.image}
                alt={`${person.petName} — ${person.name}`}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover transition-[filter] duration-500 ${
                  person.petAvatarUrl ? '' : asset.cropClass
                } ${person.status === 'sleep' ? 'brightness-[0.82] saturate-[0.75]' : ''}`}
              />

              {/* Subtle ambient state overlay right on the pet portrait */}
              {person.status === 'sleep' && (
                <div className="pointer-events-none absolute top-1.5 right-2 flex flex-col items-end font-display font-bold text-white/95 drop-shadow">
                  <span className="animate-zzz text-xs">z</span>
                  <span className="animate-zzz text-[10px]" style={{ animationDelay: '0.8s' }}>z</span>
                </div>
              )}

              {person.status === 'school' && (
                <div
                  className="pointer-events-none absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-sm"
                  style={{ backgroundColor: 'rgba(185, 137, 74, 0.92)' }}
                  title="Зайнята в школі"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                </div>
              )}

              {person.status === 'commute' && (
                <div
                  className="pointer-events-none absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-sm"
                  style={{ backgroundColor: 'rgba(122, 117, 156, 0.92)' }}
                >
                  <Navigation className="h-3.5 w-3.5" />
                </div>
              )}

              {person.status === 'talk' && (
                <div
                  className="pointer-events-none absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-sm"
                  style={{ backgroundColor: 'rgba(90, 126, 168, 0.92)' }}
                >
                  <Headphones className="h-3.5 w-3.5" />
                </div>
              )}
            </div>

            {/* Live floating emoji reaction over the pet */}
            {burst && (
              <span
                key={burst.id}
                className="animate-float-up pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 text-2xl z-20"
              >
                {burst.emoji}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {person.userAvatarUrl && (
                    <img
                      src={person.userAvatarUrl}
                      alt={person.name}
                      className="h-6 w-6 shrink-0 rounded-full object-cover"
                      style={{ border: '1px solid var(--app-border-strong)' }}
                    />
                  )}
                  <h3 className="font-display text-lg font-bold tracking-tight truncate">
                    {person.name}
                  </h3>
                  <span className="text-xs font-medium text-[var(--app-ink-muted)] whitespace-nowrap shrink-0">
                    {person.petName}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--app-ink-muted)] tabular-nums">
                  <span>{person.city || 'Місто'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{formatClock(person.timezone, nowMs)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--app-ink)' }}>
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: statusObj.dotColor }}
                    />
                    {getLocalizedStatusShort(person.status, lang, person.gender)}
                  </span>
                </div>
              </div>
              {isSelf && (
                <button
                  onClick={onOpenProfile}
                  title="Налаштувати профіль і тваринку"
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] transition-colors cursor-pointer"
                  style={{ backgroundColor: 'var(--app-surface)' }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Expressive virtual pet speech bubble */}
            <div
              className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] leading-snug"
              style={{
                backgroundColor: 'var(--app-surface-strong)',
                border: '1px solid var(--app-border)',
                color: 'var(--app-ink)',
              }}
            >
              {!recentReaction && (
                <span className="shrink-0" style={{ color: visual.tint }}>
                  <StatusAccessoryIcon status={person.status} />
                </span>
              )}
              <span className="truncate">{bubbleText}</span>
            </div>

            {person.status === 'offended' && person.offendedReason && (
              <div
                className="mt-2 rounded-xl px-2.5 py-1.5 text-[11px] leading-snug"
                style={{
                  backgroundColor: 'rgba(184, 90, 106, 0.14)',
                  border: '1px solid rgba(184, 90, 106, 0.35)',
                  color: 'var(--app-ink)',
                }}
              >
                <span className="font-semibold">Причина: </span>
                {person.offendedReason}
              </div>
            )}

            {isSelf && editingNote ? (
              <form
                className="mt-2 flex items-center gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveNote();
                }}
              >
                <input
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  maxLength={120}
                  autoFocus
                  placeholder="Короткий підпис..."
                  className="min-w-0 flex-1 rounded-xl px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--app-surface-strong)',
                    border: '1px solid var(--app-border-strong)',
                    color: 'var(--app-ink)',
                  }}
                />
                <button
                  type="submit"
                  className="btn-accent min-h-[30px] min-w-[30px] flex items-center justify-center rounded-xl cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                disabled={!isSelf}
                onClick={() => isSelf && setEditingNote(true)}
                className={`mt-1.5 block w-full text-left text-[11px] leading-relaxed text-[var(--app-ink-muted)] truncate ${
                  isSelf ? 'hover:text-[var(--app-ink)] cursor-pointer' : 'cursor-default'
                }`}
              >
                {person.statusNote || (isSelf ? 'Додати короткий статус...' : 'Без підпису')}
                {' · '}
                {person.online ? 'онлайн' : formatRelativeTime(person.lastSeen)}
              </button>
            )}
          </div>
        </div>

        {/* Virtual Pet care meters + quick interactions */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 pt-2.5"
          style={{ borderTop: '1px solid var(--app-border)' }}
        >
          <div className="flex items-center gap-3.5 text-[11px] text-[var(--app-ink-muted)] tabular-nums">
            <div className="flex items-center gap-1.5">
              <span>Тепло</span>
              <div className="h-1.5 w-14 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--app-surface-strong)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${affection}%`, backgroundColor: 'var(--app-accent)' }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span>Сили</span>
              <div className="h-1.5 w-14 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--app-surface-strong)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${energy}%`, backgroundColor: visual.tint }}
                />
              </div>
            </div>
          </div>

          {isSelf ? (
            <span className="text-[11px] text-[var(--app-ink-muted)]">
              Гладить і годує друг
            </span>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  triggerPetBurst(person.id, '🤍');
                  onInteractPet(person.id, 'pet');
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-medium cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--app-surface-strong)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--app-ink)',
                }}
              >
                <Heart className="h-3 w-3" style={{ color: 'var(--app-accent)' }} />
                Погладити
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerPetBurst(person.id, '🍵');
                  onInteractPet(person.id, 'treat');
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-medium cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--app-surface-strong)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--app-ink)',
                }}
              >
                <Cookie className="h-3 w-3" style={{ color: '#b9894a' }} />
                Смаколик
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="surface-panel rounded-3xl p-4 sm:p-6">
      {/* Calm editorial header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
            Ми поруч
          </h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--app-ink-muted)] tabular-nums">
            <span>{distanceKm} км між вами</span>
            <span aria-hidden="true">·</span>
            <span>{daysTogether} дн разом</span>
            {activeToast && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium" style={{ color: 'var(--app-accent)' }}>
                  {activeToast}
                </span>
              </>
            )}
          </div>
        </div>

        <button
          onClick={onOpenTheme}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          style={{
            backgroundColor: 'var(--app-surface-strong)',
            border: '1px solid var(--app-border)',
            color: 'var(--app-ink)',
          }}
        >
          <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--app-accent)' }} />
          Фон і палітра
        </button>
      </div>

      {/* Waiting for friend invite banner */}
      {waitingForFriend && (
        <div
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
          style={{
            backgroundColor: 'var(--app-accent-soft)',
            border: '1px solid var(--app-accent)',
          }}
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold">Очікуємо, поки приєднається друг</div>
            <div className="mt-0.5 text-xs text-[var(--app-ink-muted)]">
              Надішли йому цей код — щойно введе, ви побачите одне одного наживо
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="rounded-xl px-3.5 py-2 font-mono-num text-sm font-bold tracking-widest"
              style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
            >
              {roomId}
            </span>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="btn-accent inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {codeCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {codeCopied ? 'Скопійовано' : 'Посилання'}
            </button>
          </div>
        </div>
      )}

      {/* Prominent alert banner when friend is currently offended */}
      {friend.status === 'offended' && (
        <div
          className="mb-4 flex items-start gap-3 rounded-2xl p-3.5 text-xs"
          style={{
            backgroundColor: 'rgba(184, 90, 106, 0.16)',
            border: '1px solid rgba(184, 90, 106, 0.48)',
            color: 'var(--app-ink)',
          }}
        >
          <span className="text-lg leading-none mt-0.5">🥺</span>
          <div className="min-w-0 flex-1">
            <div className="font-semibold">
              {friend.name}: {getLocalizedStatusShort('offended', lang, friend.gender)}
            </div>
            <div className="mt-0.5 text-[var(--app-ink)] leading-relaxed">
              {friend.offendedReason
                ? `Причина: ${friend.offendedReason}`
                : 'Причину не вказано — напиши щось тепле в чаті'}
            </div>
          </div>
        </div>
      )}

      {/* Both companions side by side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
        {renderCompanion(me, true)}
        {renderCompanion(friend, false)}
      </div>

      {/* Availability Status selector + Auto-status from phone activity */}
      <div className="mt-5 pt-4" style={{ borderTop: '1px solid var(--app-border)' }}>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--app-ink-muted)]">
            Статус і поведінка тваринки
          </span>
          <button
            type="button"
            onClick={() => setShowAutoConfig((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer hover:underline"
            style={{ color: autoPetStatus ? 'var(--app-accent)' : 'var(--app-ink-muted)' }}
          >
            <Activity className="h-3 w-3" />
            Авто за активністю: {autoPetStatus ? 'увімк.' : 'вимк.'}
          </button>
        </div>

        {showAutoConfig && (
          <div
            className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 text-xs"
            style={{ backgroundColor: 'var(--app-surface-muted)' }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoPetStatus}
                  onChange={(e) => onSetAutoPetStatus(e.target.checked)}
                />
                <span>Автоматично змінювати статус тваринки</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={schoolHoursEnabled}
                  onChange={(e) => onSetSchoolHoursEnabled(e.target.checked)}
                />
                <span>Години школи/пар</span>
              </label>
            </div>
            {schoolHoursEnabled && (
              <div className="flex items-center gap-1.5 font-mono-num">
                <input
                  type="time"
                  value={schoolStart}
                  onChange={(e) => onSetSchoolHours(e.target.value, schoolEnd)}
                  className="rounded-lg px-2 py-1 text-xs outline-none"
                  style={{ backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
                />
                <span>—</span>
                <input
                  type="time"
                  value={schoolEnd}
                  onChange={(e) => onSetSchoolHours(schoolStart, e.target.value)}
                  className="rounded-lg px-2 py-1 text-xs outline-none"
                  style={{ backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
                />
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {STATUS_OPTIONS.map((opt) => {
            const active = me.status === opt.key;
            const displayLabel =
              opt.key === 'offended'
                ? getLocalizedStatusShort('offended', lang, me.gender)
                : opt.label;
            return (
              <button
                key={opt.key}
                onClick={() =>
                  onUpdateMe({
                    status: opt.key as AvailabilityStatus,
                    isSleeping: opt.key === 'sleep',
                    sleepStartedAt: opt.key === 'sleep' ? Date.now() : me.isSleeping ? null : me.sleepStartedAt,
                  })
                }
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all"
                style={{
                  backgroundColor: active
                    ? opt.key === 'offended'
                      ? '#b85a6a'
                      : 'var(--app-accent)'
                    : 'var(--app-surface-muted)',
                  color: active ? '#ffffff' : 'var(--app-ink)',
                }}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? 'currentColor' : opt.dotColor, opacity: active ? 0.85 : 1 }}
                />
                {displayLabel}
              </button>
            );
          })}
        </div>

        {/* Optional reason input when user selects "Я образилася / Я образився" */}
        {me.status === 'offended' && (
          <form
            className="mt-3 space-y-2 rounded-2xl p-3"
            style={{
              backgroundColor: 'rgba(184, 90, 106, 0.12)',
              border: '1px solid rgba(184, 90, 106, 0.35)',
            }}
            onSubmit={handleSaveAndSendOffended}
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={offendedDraft}
                onChange={(e) => setOffendedDraft(e.target.value)}
                maxLength={200}
                placeholder="Чому ти образилась(-вся)? (необовʼязково)"
                className="min-w-0 flex-1 min-h-[40px] rounded-xl px-3 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--app-surface-strong)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--app-ink)',
                }}
              />
              <button
                type="button"
                onClick={() => handleSaveAndSendOffended()}
                className="min-h-[40px] rounded-xl px-4 text-xs font-semibold text-white cursor-pointer whitespace-nowrap active:scale-[0.98] transition-transform"
                style={{ backgroundColor: '#b85a6a' }}
              >
                Надіслати другу
              </button>
            </div>
            {offendedSavedFlash && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold" style={{ color: '#b85a6a' }}>
                <span className="inline-flex items-center gap-1">
                  <Check className="h-3.5 w-3.5" />
                  {offendedSavedFlash}
                </span>
                {onOpenChat && (
                  <button
                    type="button"
                    onClick={onOpenChat}
                    className="underline cursor-pointer"
                  >
                    Переглянути в чаті →
                  </button>
                )}
              </div>
            )}
          </form>
        )}
      </div>

      {/* Quick Emotional Nudges that react directly on the friend's pet */}
      <div className="mt-5 pt-4" style={{ borderTop: '1px solid var(--app-border)' }}>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--app-ink-muted)]">
            Емоції для {friend.petName} ({friend.name})
          </span>
          <span className="text-[11px] text-[var(--app-ink-muted)]">
            тваринка друга одразу відреагує
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {NUDGE_OPTIONS.map((nudge) => (
            <button
              key={nudge.key}
              onClick={() => onSendNudge(nudge.key, nudge.label, nudge.message)}
              className="group flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-transform active:scale-[0.97]"
              style={{
                backgroundColor: 'var(--app-surface-strong)',
                border: '1px solid var(--app-border)',
                color: 'var(--app-ink)',
              }}
            >
              <span className="text-base leading-none">{nudge.emoji}</span>
              <span className="truncate">{nudge.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
