import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  Palette,
  PlaySquare,
  Share2,
  Sparkles,
} from 'lucide-react';
import { formatClock, PET_ASSETS } from '../constants';
import { getGenderLabel, tr } from '../lib/i18n';
import type { AppLanguage, MemberProfile } from '../types';

interface InviteGateViewProps {
  lang: AppLanguage;
  inviteCode: string;
  initialFriendCode?: string;
  me: MemberProfile;
  busy?: boolean;
  onJoinByCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onOpenTheme: () => void;
  onLogout: () => void;
}

const LOCKED_FEATURES = [
  { icon: MessageCircle, title: 'Чат онлайн і офлайн', note: 'Листування, турбота й нагадування' },
  { icon: PlaySquare, title: 'Музика і фільми разом', note: 'Spotify, Telegram, YouTube та синхронний Play/Pause' },
  { icon: Sparkles, title: 'Банка настрою', note: 'Окремі банки настрою з історією' },
  { icon: Moon, title: 'Трекер сну', note: 'Порівняння ритму за нормою 8 годин' },
];

export const InviteGateView: React.FC<InviteGateViewProps> = ({
  lang,
  inviteCode,
  initialFriendCode = '',
  me,
  busy = false,
  onJoinByCode,
  onOpenTheme,
  onLogout,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedWhat, setCopiedWhat] = useState<'link' | 'code' | null>(null);
  const [friendCodeDraft, setFriendCodeDraft] = useState(initialFriendCode);
  const [joinError, setJoinError] = useState('');

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, []);

  const inviteUrl = `${window.location.origin}/?invite=${encodeURIComponent(inviteCode)}`;
  const asset = PET_ASSETS[me.petKind] || PET_ASSETS.shiba;

  const copyText = (value: string, what: 'link' | 'code') => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedWhat(what);
    window.setTimeout(() => setCopiedWhat(null), 1800);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Запрошення в Poruch',
          text: `Приєднуйся до нашого спільного простору Poruch! Мій код: ${inviteCode}`,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    copyText(inviteUrl, 'link');
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError('');
    if (!friendCodeDraft.trim()) {
      setJoinError('Введи код друга.');
      return;
    }
    const res = await onJoinByCode(friendCodeDraft.trim().toUpperCase());
    if (!res.ok && res.error) setJoinError(res.error);
  };

  return (
    <div className="mx-auto max-w-[780px] space-y-5">
      <section className="surface-panel rounded-3xl p-5 sm:p-8 space-y-6">
        {/* User's own profile */}
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5"
          style={{ borderBottom: '1px solid var(--app-border)' }}
        >
          <div className="flex items-center gap-4">
            <div
              className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-2xl animate-gentle-bob"
              style={{ border: '1.5px solid var(--app-accent)' }}
            >
              <img
                src={me.petAvatarUrl || asset.image}
                alt={me.petName}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${me.petAvatarUrl ? '' : asset.cropClass}`}
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {me.userAvatarUrl && (
                  <img
                    src={me.userAvatarUrl}
                    alt={me.name}
                    className="h-7 w-7 rounded-full object-cover shrink-0"
                    style={{ border: '1px solid var(--app-border-strong)' }}
                  />
                )}
                <h1 className="font-display text-2xl font-bold tracking-tight truncate">{me.name}</h1>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--app-ink-muted)] tabular-nums">
                <span>Тваринка: {me.petName}</span>
                <span aria-hidden="true">·</span>
                <span>{me.city || 'Київ'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{formatClock(me.timezone, nowMs)}</span>
              </div>
              <div className="mt-1.5 text-xs text-[var(--app-ink-muted)]">
                {me.gender ? `${getGenderLabel(me.gender, lang)} · ` : ''}
                {tr(lang, 'waitingPair')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenTheme}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
            >
              <Palette className="h-3.5 w-3.5" />
              Фон
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Вийти
            </button>
          </div>
        </div>

        {/* Own unique invite code + link */}
        <div className="space-y-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              Зʼєднайся зі своїм другом
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--app-ink-muted)] max-w-xl">
              Надішли другу свій код чи посилання — або введи код друга нижче. Щойно ви зʼєднаєтесь, на обох телефонах одночасно відкриється весь Poruch.
            </p>
          </div>

          <div
            className="rounded-2xl p-4 sm:p-5 space-y-4"
            style={{ backgroundColor: 'var(--app-surface-muted)', border: '1.5px solid var(--app-accent)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--app-ink-muted)]">
                Твій унікальний код запрошення
              </span>
              <span className="font-mono-num text-2xl font-bold tracking-[0.16em]">
                {inviteCode}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div
                className="min-w-0 flex-1 truncate rounded-xl px-3.5 py-2.5 font-mono-num text-xs"
                style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
              >
                {inviteUrl}
              </div>
              <button
                type="button"
                onClick={() => copyText(inviteUrl, 'link')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
              >
                {copiedWhat === 'link' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedWhat === 'link' ? tr(lang, 'copied') : tr(lang, 'copyLinkBtn')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleShare}
                className="btn-accent inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold cursor-pointer"
              >
                <Share2 className="h-4 w-4" />
                {tr(lang, 'inviteBtn')}
              </button>
              <button
                type="button"
                onClick={() => copyText(inviteCode, 'code')}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
              >
                {copiedWhat === 'code' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedWhat === 'code' ? tr(lang, 'copied') : tr(lang, 'copyCodeBtn')}
              </button>
            </div>
          </div>

          {/* Direct join-by-friend-code form */}
          <form
            onSubmit={handleJoinSubmit}
            className="rounded-2xl p-4 space-y-3"
            style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <KeyRound className="h-4 w-4" style={{ color: 'var(--app-accent)' }} />
              Ввести код друга
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={friendCodeDraft}
                onChange={(e) => setFriendCodeDraft(e.target.value)}
                maxLength={12}
                placeholder="Наприклад, H42-V9G"
                className="min-w-0 flex-1 min-h-[44px] rounded-xl px-3.5 font-mono-num text-sm uppercase tracking-wider outline-none"
                style={{
                  backgroundColor: 'var(--app-surface-muted)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--app-ink)',
                }}
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-accent inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold cursor-pointer shrink-0 disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Приєднатися
              </button>
            </div>
            {joinError && (
              <div className="text-xs font-medium" style={{ color: '#e57b8a' }}>
                {joinError}
              </div>
            )}
          </form>
        </div>
      </section>

      {/* Locked shared features preview */}
      <section className="surface-panel rounded-3xl p-5 sm:p-6">
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[var(--app-ink-muted)]">
            Що відкриється після приєднання друга
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--app-ink-muted)]">
            <Lock className="h-3 w-3" />
            Потрібна пара
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {LOCKED_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="flex items-start gap-3 rounded-2xl p-3.5 opacity-65"
                style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
              >
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'var(--app-surface-strong)' }}
                >
                  <Icon className="h-4 w-4 text-[var(--app-ink-muted)]" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{feat.title}</div>
                  <div className="text-xs text-[var(--app-ink-muted)]">{feat.note}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
