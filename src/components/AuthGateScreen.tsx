import React, { useState } from 'react';
import { AlertTriangle, Check, Heart, Loader2, LogIn, UserPlus } from 'lucide-react';
import { COMMON_TIMEZONES, PET_ASSETS } from '../constants';
import { LANGUAGE_OPTIONS } from '../lib/i18n';
import type { RegisterInput } from '../hooks/useFirebaseAuth';
import type { AppLanguage, MemberGender, PetKind } from '../types';

interface AuthGateScreenProps {
  lang: AppLanguage;
  onSetLang: (lang: AppLanguage) => void;
  inviteCodeFromUrl: string;
  isConfigured: boolean;
  busy: boolean;
  onLogin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onRegister: (input: RegisterInput) => Promise<{ ok: boolean; error?: string }>;
}

export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({
  lang,
  onSetLang,
  inviteCodeFromUrl,
  isConfigured,
  busy,
  onLogin,
  onRegister,
}) => {
  const [mode, setMode] = useState<'register' | 'login'>(inviteCodeFromUrl ? 'register' : 'register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [gender, setGender] = useState<MemberGender>('female');
  const [birthday, setBirthday] = useState('');
  const [city, setCity] = useState('Київ');
  const [timezone, setTimezone] = useState(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Kyiv';
    } catch {
      return 'Europe/Kyiv';
    }
  });
  const [petKind, setPetKind] = useState<PetKind>('shiba');
  const [petName, setPetName] = useState(PET_ASSETS.shiba.defaultName);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Введи email і пароль.');
      return;
    }
    if (mode === 'login') {
      const res = await onLogin(email, password);
      if (!res.ok && res.error) setError(res.error);
      return;
    }

    if (!name.trim()) {
      setError('Вкажи своє імʼя.');
      return;
    }
    if (password.length < 6) {
      setError('Пароль має містити щонайменше 6 символів.');
      return;
    }
    if (!city.trim()) {
      setError('Вкажи своє місто для погоди та підрахунку відстані.');
      return;
    }

    const res = await onRegister({
      name: name.trim(),
      gender,
      birthday,
      city: city.trim(),
      timezone,
      petKind,
      petName: petName.trim() || PET_ASSETS[petKind].defaultName,
      email: email.trim(),
      password,
      language: lang,
      autoJoinCode: inviteCodeFromUrl || undefined,
    });
    if (!res.ok && res.error) setError(res.error);
  };

  return (
    <div className="dark starry-backdrop relative min-h-screen w-full overflow-x-clip flex items-center justify-center p-4 sm:p-6">
      <div className="starry-layer-a" aria-hidden="true" />
      <div className="starry-layer-b" aria-hidden="true" />

      <div
        className="surface-strong relative z-10 w-full max-w-[540px] rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5"
        style={{ border: '1px solid var(--app-border-strong)' }}
      >
        {/* Top brand + language selector */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-2xl"
              style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-accent)' }}
            >
              <Heart className="h-5 w-5 fill-current" />
            </div>
            <div>
              <div className="font-display text-xl font-extrabold tracking-tight leading-none">
                Poruch
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--app-ink-muted)]">
                Приватний простір для двох
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = lang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onSetLang(opt.code)}
                  className="min-h-[30px] rounded-lg px-2 text-[11px] font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--app-accent)' : 'var(--app-surface-muted)',
                    color: active ? 'var(--app-accent-ink)' : 'var(--app-ink-muted)',
                  }}
                  title={opt.label}
                >
                  {opt.flag} {opt.short}
                </button>
              );
            })}
          </div>
        </div>

        {/* Firebase config reminder if placeholder keys are still present */}
        {!isConfigured && (
          <div
            className="flex items-start gap-2.5 rounded-2xl p-3.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'rgba(217, 155, 67, 0.14)',
              border: '1px solid rgba(217, 155, 67, 0.4)',
              color: 'var(--app-ink)',
            }}
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" style={{ color: '#e6b15c' }} />
            <div>
              <span className="font-semibold">Потрібно додати ключі Firebase:</span>{' '}
              встав свій <span className="font-mono-num">firebaseConfig</span> у файл{' '}
              <span className="font-mono-num">src/firebaseConfig.ts</span> (та увімкни
              Authentication → Email/Password і Cloud Firestore у консолі Firebase).
            </div>
          </div>
        )}

        {/* Invite link banner */}
        {inviteCodeFromUrl && (
          <div
            className="flex items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs"
            style={{
              backgroundColor: 'var(--app-accent-soft)',
              border: '1px solid var(--app-accent)',
            }}
          >
            <div>
              <div className="font-semibold">Запрошення від друга</div>
              <div className="text-[11px] text-[var(--app-ink-muted)]">
                Після реєстрації ти автоматично приєднаєшся до коду{' '}
                <span className="font-mono-num font-semibold text-[var(--app-ink)]">
                  {inviteCodeFromUrl}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Switch tabs: Register / Login */}
        <div
          className="grid grid-cols-2 gap-1.5 rounded-2xl p-1"
          style={{ backgroundColor: 'var(--app-surface-muted)' }}
        >
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: mode === 'register' ? 'var(--app-accent)' : 'transparent',
              color: mode === 'register' ? 'var(--app-accent-ink)' : 'var(--app-ink-muted)',
            }}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Реєстрація
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: mode === 'login' ? 'var(--app-accent)' : 'transparent',
              color: mode === 'login' ? 'var(--app-accent-ink)' : 'var(--app-ink-muted)',
            }}
          >
            <LogIn className="h-3.5 w-3.5" />
            Вхід
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              {/* Name + Gender */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-[var(--app-ink-muted)]">
                  Твоє імʼя
                  <input
                    type="text"
                    autoComplete="given-name"
                    autoCapitalize="words"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={28}
                    placeholder="Наприклад, Софія"
                    className="mt-1 w-full min-h-[42px] rounded-xl px-3 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--app-surface-muted)',
                      border: '1px solid var(--app-border)',
                      color: 'var(--app-ink)',
                    }}
                  />
                </label>

                <div className="text-xs font-medium text-[var(--app-ink-muted)]">
                  Стать
                  <div className="mt-1 grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { key: 'female', label: 'Дівчина' },
                        { key: 'male', label: 'Хлопець' },
                      ] as const
                    ).map((g) => {
                      const active = gender === g.key;
                      return (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() => setGender(g.key)}
                          className="min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                            color: active ? 'var(--app-accent)' : 'var(--app-ink-muted)',
                            border: active ? '1px solid var(--app-accent)' : '1px solid var(--app-border)',
                          }}
                        >
                          {g.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Birthday + City */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-[var(--app-ink-muted)]">
                  Дата народження (для чек-листа подарунків)
                  <input
                    type="date"
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    className="mt-1 w-full min-h-[42px] rounded-xl px-3 text-sm font-mono-num outline-none"
                    style={{
                      backgroundColor: 'var(--app-surface-muted)',
                      border: '1px solid var(--app-border)',
                      color: 'var(--app-ink)',
                    }}
                  />
                </label>

                <label className="block text-xs font-medium text-[var(--app-ink-muted)]">
                  Місто (погода та відстань)
                  <input
                    type="text"
                    autoComplete="address-level2"
                    autoCapitalize="words"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    maxLength={40}
                    placeholder="Київ, Варшава, Львів..."
                    className="mt-1 w-full min-h-[42px] rounded-xl px-3 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--app-surface-muted)',
                      border: '1px solid var(--app-border)',
                      color: 'var(--app-ink)',
                    }}
                  />
                </label>
              </div>

              {/* Timezone */}
              <label className="block text-xs font-medium text-[var(--app-ink-muted)]">
                Часовий пояс
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="mt-1 w-full min-h-[42px] rounded-xl px-3 text-sm outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--app-surface-muted)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </label>

              {/* Pet Picker + Pet Name */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--app-ink-muted)]">
                  Твій віртуальний улюбленець
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['shiba', 'cat'] as PetKind[]).map((kind) => {
                    const asset = PET_ASSETS[kind];
                    const active = petKind === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => {
                          setPetKind(kind);
                          if (petName === PET_ASSETS.shiba.defaultName || petName === PET_ASSETS.cat.defaultName) {
                            setPetName(asset.defaultName);
                          }
                        }}
                        className="flex items-center gap-2.5 rounded-2xl p-2 text-left cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                          border: active ? '1.5px solid var(--app-accent)' : '1px solid var(--app-border)',
                        }}
                      >
                        <img
                          src={asset.image}
                          alt={asset.label}
                          className="h-11 w-11 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold truncate">{asset.label}</div>
                          <div className="text-[10px] text-[var(--app-ink-muted)] truncate">
                            {asset.defaultName}
                          </div>
                        </div>
                        {active && <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent)' }} />}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  autoComplete="off"
                  autoCapitalize="words"
                  value={petName}
                  onChange={(e) => setPetName(e.target.value)}
                  maxLength={24}
                  placeholder="Імʼя тваринки"
                  className="w-full min-h-[40px] rounded-xl px-3 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--app-surface-muted)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                />
              </div>
            </>
          )}

          {/* Email & Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-[var(--app-ink-muted)]">
              Email
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="mt-1 w-full min-h-[42px] rounded-xl px-3 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--app-surface-muted)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--app-ink)',
                }}
              />
            </label>
            <label className="block text-xs font-medium text-[var(--app-ink-muted)]">
              Пароль
              <input
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Мінімум 6 символів"
                className="mt-1 w-full min-h-[42px] rounded-xl px-3 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--app-surface-muted)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--app-ink)',
                }}
              />
            </label>
          </div>

          {error && (
            <div
              className="rounded-xl px-3.5 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: 'rgba(214, 92, 108, 0.16)',
                border: '1px solid rgba(214, 92, 108, 0.45)',
                color: '#ffb4bf',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !isConfigured}
            className="btn-accent w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'register'
              ? inviteCodeFromUrl
                ? 'Зареєструватися і приєднатися'
                : 'Створити акаунт'
              : 'Увійти'}
          </button>
        </form>
      </div>
    </div>
  );
};
