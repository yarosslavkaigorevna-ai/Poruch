import React, { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Droplets,
  RefreshCw,
  Sun,
  Wind,
} from 'lucide-react';
import type { MemberProfile } from '../types';

interface WeatherData {
  city: string;
  resolvedName: string;
  country: string;
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  precipitationMm: number;
  weatherCode: number;
  isDay: boolean;
  fetchedAt: number;
}

interface WeatherPairCardProps {
  me: MemberProfile;
  friend: MemberProfile;
}

const WEATHER_ENABLED_KEY = 'poruch_weather_enabled_v1';

function describeWmo(code: number): { label: string; kind: 'sun' | 'cloud' | 'rain' | 'snow' | 'fog' | 'storm' } {
  if (code === 0) return { label: 'Ясно', kind: 'sun' };
  if (code <= 3) return { label: 'Хмарно', kind: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Туман', kind: 'fog' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Дощ', kind: 'rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Сніг', kind: 'snow' };
  if (code >= 95) return { label: 'Гроза', kind: 'storm' };
  return { label: 'Мінливо', kind: 'cloud' };
}

function WeatherGlyph({ kind }: { kind: ReturnType<typeof describeWmo>['kind'] }) {
  switch (kind) {
    case 'sun':
      return <Sun className="h-6 w-6 text-amber-400" />;
    case 'rain':
      return <CloudRain className="h-6 w-6 text-sky-400" />;
    case 'snow':
      return <CloudSnow className="h-6 w-6 text-blue-200" />;
    case 'fog':
      return <CloudFog className="h-6 w-6 text-[var(--app-ink-muted)]" />;
    case 'storm':
      return <CloudLightning className="h-6 w-6 text-indigo-400" />;
    default:
      return <Cloud className="h-6 w-6 text-[var(--app-ink-muted)]" />;
  }
}

export const WeatherPairCard: React.FC<WeatherPairCardProps> = ({ me, friend }) => {
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(WEATHER_ENABLED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [myWeather, setMyWeather] = useState<WeatherData | null>(null);
  const [friendWeather, setFriendWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleEnabled = () => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(WEATHER_ENABLED_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const fetchCityWeather = useCallback(async (city: string): Promise<WeatherData | null> => {
    const clean = city.trim();
    if (!clean) return null;
    const res = await fetch(`/api/weather?city=${encodeURIComponent(clean)}`);
    if (!res.ok) return null;
    return (await res.json()) as WeatherData;
  }, []);

  const loadBoth = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    try {
      const [w1, w2] = await Promise.all([
        fetchCityWeather(me.city || 'Київ'),
        fetchCityWeather(friend.city || 'Варшава'),
      ]);
      setMyWeather(w1);
      setFriendWeather(w2);
      if (!w1 && !w2) setError('Не вдалося завантажити погоду для вказаних міст.');
    } catch {
      setError('Немає звʼязку з сервісом погоди.');
    } finally {
      setLoading(false);
    }
  }, [enabled, me.city, friend.city, fetchCityWeather]);

  useEffect(() => {
    if (enabled) loadBoth();
  }, [enabled, loadBoth]);

  if (!enabled) {
    return (
      <div className="surface-panel rounded-3xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-accent)' }}
          >
            <Cloud className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold">Погода у ваших містах</div>
            <div className="text-[11px] text-[var(--app-ink-muted)] truncate">
              За бажанням: температура, вітер і дощ у {me.city || 'твоєму місті'} та {friend.city || 'місті друга'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleEnabled}
          className="btn-accent min-h-[38px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          Увімкнути
        </button>
      </div>
    );
  }

  const renderTile = (label: string, cityFallback: string, data: WeatherData | null) => {
    const info = data ? describeWmo(data.weatherCode) : null;
    return (
      <div
        className="rounded-2xl p-3.5 flex flex-col justify-between gap-2"
        style={{ backgroundColor: 'var(--app-surface-muted)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] text-[var(--app-ink-muted)] truncate">{label}</div>
            <div className="font-display text-sm font-bold truncate">
              {data?.resolvedName || cityFallback}
            </div>
          </div>
          {info ? <WeatherGlyph kind={info.kind} /> : <Cloud className="h-5 w-5 text-[var(--app-ink-muted)]" />}
        </div>

        {data && info ? (
          <>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-extrabold tabular-nums">
                {data.tempC > 0 ? `+${data.tempC}°` : `${data.tempC}°`}
              </span>
              <span className="text-xs text-[var(--app-ink-muted)]">{info.label}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--app-ink-muted)] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Wind className="h-3 w-3" /> {data.windKmh} км/год
              </span>
              <span className="inline-flex items-center gap-1">
                <Droplets className="h-3 w-3" /> {data.humidity}%
              </span>
              <span>відчуття {data.feelsLikeC}°</span>
            </div>
          </>
        ) : (
          <div className="text-xs text-[var(--app-ink-muted)]">
            {loading ? 'Оновлюємо...' : 'Немає даних для міста'}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="surface-panel rounded-3xl p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold tracking-tight">Погода поруч</h3>
          <p className="text-[11px] text-[var(--app-ink-muted)]">
            Живий прогноз Open-Meteo у двох містах
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={loadBoth}
            disabled={loading}
            aria-label="Оновити погоду"
            className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-xl cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={toggleEnabled}
            className="min-h-[34px] rounded-xl px-2.5 text-[11px] font-medium text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
          >
            Сховати
          </button>
        </div>
      </div>

      {error && <div className="text-xs text-rose-400">{error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {renderTile(me.name, me.city || 'Київ', myWeather)}
        {renderTile(friend.name, friend.city || 'Варшава', friendWeather)}
      </div>
    </section>
  );
};
