import React, { useState } from 'react';
import type { PetKind } from '../types';

export type SleepMoodKey = 'great' | 'good' | 'tired' | 'bad' | 'none';

export interface SleepMoodMeta {
  key: SleepMoodKey;
  label: string;
  shortHint: string;
  barColor: string;
  accentColor: string;
  cardBg: string;
  inkColor: string;
  phrases: string[];
}

export function evaluateSleepMood(hours: number | null): SleepMoodMeta {
  if (hours === null || !Number.isFinite(hours) || hours <= 0) {
    return {
      key: 'none',
      label: 'Немає запису',
      shortHint: 'Додай сон або обери інший день',
      barColor: 'var(--app-border-strong)',
      accentColor: 'var(--app-ink-muted)',
      cardBg: 'var(--app-surface-muted)',
      inkColor: 'var(--app-ink)',
      phrases: ['Чекаю на перший запис сну', 'Натисни «Я лягаю спати» перед сном'],
    };
  }
  if (hours < 6) {
    return {
      key: 'bad',
      label: 'Погано',
      shortHint: 'Менше 6 год — дуже мало сну',
      barColor: '#252830',
      accentColor: '#d95b5b',
      cardBg: 'rgba(32, 35, 42, 0.16)',
      inkColor: 'var(--app-ink)',
      phrases: [
        'Мені так похмуро без сну…',
        'Будь ласка, відпочинь сьогодні раніше',
        'Навіть хмарка наді мною зʼявилась',
      ],
    };
  }
  if (hours < 8) {
    return {
      key: 'tired',
      label: 'Не дуже добре',
      shortHint: 'Не дотягує до норми 8 год',
      barColor: '#b9894a',
      accentColor: '#b9894a',
      cardBg: 'rgba(185, 137, 74, 0.12)',
      inkColor: 'var(--app-ink)',
      phrases: [
        'Трохи позіхаю… ще б годинку сну',
        'Майже норма, але оченята ще сонні',
        'Сьогодні краще лягти раніше',
      ],
    };
  }
  if (hours < 9) {
    return {
      key: 'good',
      label: 'Хорошо',
      shortHint: 'Норма 8 год виконана',
      barColor: '#3f8c68',
      accentColor: '#3f8c68',
      cardBg: 'rgba(63, 140, 104, 0.11)',
      inkColor: 'var(--app-ink)',
      phrases: [
        'Класно виспались, настрій чудовий!',
        'Усміхаюсь і махаю хвостиком',
        'Норма 8 годин виконана!',
      ],
    };
  }
  return {
    key: 'great',
    label: 'Дуже добре',
    shortHint: 'Повний запас сил на весь день',
    barColor: '#2c9a6a',
    accentColor: '#2c9a6a',
    cardBg: 'rgba(44, 154, 106, 0.14)',
    inkColor: 'var(--app-ink)',
    phrases: [
      'Сяю від щастя — сон ідеальний!',
      'Стільки енергії на весь день!',
      'Найкращий сон за тиждень!',
    ],
  };
}

interface SleepCompanionPetProps {
  petKind: PetKind;
  petName: string;
  ownerName: string;
  hours: number | null;
  detailLine: string;
  compact?: boolean;
}

interface Palette {
  body: string;
  belly: string;
  earInner: string;
  outline: string;
  cheek: string;
  eye: string;
  nose: string;
  glow: string;
}

function getPetPalette(petKind: PetKind, mood: SleepMoodKey): Palette {
  if (mood === 'bad') {
    // Gloomy dark charcoal-black look explicitly requested when sleep < 6h
    return {
      body: '#2c2f37',
      belly: '#3d414b',
      earInner: '#4c4650',
      outline: '#14161b',
      cheek: 'rgba(130, 138, 160, 0.25)',
      eye: '#e5e7eb',
      nose: '#121318',
      glow: 'rgba(28, 30, 38, 0.45)',
    };
  }
  if (mood === 'tired') {
    return petKind === 'cat'
      ? {
          body: '#c8c3cf',
          belly: '#e7e4ec',
          earInner: '#cfafb9',
          outline: '#56515e',
          cheek: 'rgba(202, 150, 162, 0.28)',
          eye: '#393440',
          nose: '#75626d',
          glow: 'rgba(185, 137, 74, 0.18)',
        }
      : {
          body: '#d4b898',
          belly: '#efe3d3',
          earInner: '#c89b87',
          outline: '#5a4a39',
          cheek: 'rgba(209, 138, 120, 0.24)',
          eye: '#3a3026',
          nose: '#4a3d31',
          glow: 'rgba(185, 137, 74, 0.18)',
        };
  }
  if (mood === 'none') {
    return {
      body: petKind === 'cat' ? '#d8d4de' : '#e2cbb1',
      belly: '#f7f3ee',
      earInner: '#deb9b6',
      outline: '#655c57',
      cheek: 'rgba(220, 160, 155, 0.25)',
      eye: '#332e2c',
      nose: '#4a403c',
      glow: 'rgba(120, 120, 130, 0.12)',
    };
  }
  // good / great: bright, warm, alive
  return petKind === 'cat'
    ? {
        body: '#f3ede7',
        belly: '#fffdfb',
        earInner: '#f1b8bf',
        outline: '#4f4649',
        cheek: 'rgba(241, 138, 148, 0.42)',
        eye: '#2d2629',
        nose: '#de8e98',
        glow: 'rgba(63, 140, 104, 0.22)',
      }
    : {
        body: '#ebbc7a',
        belly: '#fdf5e8',
        earInner: '#e7a994',
        outline: '#573f29',
        cheek: 'rgba(235, 128, 110, 0.36)',
        eye: '#2f2218',
        nose: '#3a2b1f',
        glow: 'rgba(63, 140, 104, 0.22)',
      };
}

export const SleepCompanionPet: React.FC<SleepCompanionPetProps> = ({
  petKind,
  petName,
  ownerName,
  hours,
  detailLine,
  compact = false,
}) => {
  const [popping, setPopping] = useState(false);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [showBubble, setShowBubble] = useState(false);

  const meta = evaluateSleepMood(hours);
  const pal = getPetPalette(petKind, meta.key);

  const handleTap = () => {
    setPopping(true);
    setShowBubble(true);
    setPhraseIndex((prev) => (prev + 1) % meta.phrases.length);
    window.setTimeout(() => setPopping(false), 540);
  };

  const earsDrooped = meta.key === 'bad' || meta.key === 'tired';
  const sizeClass = compact ? 'h-[112px] w-[124px]' : 'h-[132px] w-[148px]';

  return (
    <div
      className="relative flex flex-col items-center justify-between gap-2.5 rounded-3xl p-4 sm:p-5 transition-colors"
      style={{
        backgroundColor: meta.cardBg,
        border: meta.key === 'bad' ? '1px solid rgba(30, 32, 38, 0.35)' : '1px solid var(--app-border)',
      }}
    >
      {/* Interactive speech bubble */}
      <div className="min-h-[26px] flex items-center justify-center">
        {showBubble ? (
          <div
            className="rounded-2xl px-3 py-1 text-[11px] font-medium shadow-sm animate-nudge-pop"
            style={{
              backgroundColor: 'var(--app-surface-strong)',
              color: 'var(--app-ink)',
              border: '1px solid var(--app-border)',
            }}
          >
            {meta.phrases[phraseIndex]}
          </div>
        ) : (
          <span className="text-[11px] text-[var(--app-ink-muted)]">
            Торкнись звірятка · {petName} ({ownerName})
          </span>
        )}
      </div>

      {/* Interactive animated SVG companion */}
      <button
        type="button"
        onClick={handleTap}
        aria-label={`Взаємодіяти з ${petName} — статус сну: ${meta.label}`}
        className={`relative flex items-center justify-center cursor-pointer outline-none focus-visible:ring-2 rounded-full ${popping ? 'animate-nudge-pop' : 'animate-gentle-bob'}`}
      >
        <svg
          viewBox="0 0 180 156"
          className={`${sizeClass} overflow-visible select-none`}
          role="img"
          aria-label={`${petName}: ${meta.label}`}
        >
          {/* Ambient glow shadow */}
          <ellipse cx="90" cy="142" rx="46" ry="9" fill={pal.glow} />

          {/* Weather / Mood FX overhead */}
          {meta.key === 'bad' && (
            <g>
              {/* Dark gloomy rain cloud */}
              <path
                d="M64 26 C64 17 72 13 80 15 C84 8 98 8 103 15 C112 14 119 20 118 28 C118 33 113 36 106 36 L72 36 C66 36 64 31 64 26 Z"
                fill="#22252d"
                stroke="#0f1116"
                strokeWidth="2"
              />
              <line x1="76" y1="38" x2="73" y2="49" stroke="#7d8fa8" strokeWidth="2.2" strokeLinecap="round" className="animate-rain" />
              <line x1="91" y1="39" x2="88" y2="51" stroke="#7d8fa8" strokeWidth="2.2" strokeLinecap="round" className="animate-rain" style={{ animationDelay: '0.45s' }} />
              <line x1="106" y1="38" x2="103" y2="49" stroke="#7d8fa8" strokeWidth="2.2" strokeLinecap="round" className="animate-rain" style={{ animationDelay: '0.85s' }} />
            </g>
          )}

          {meta.key === 'tired' && (
            <g className="animate-zzz">
              <text x="126" y="42" fill="#8b7355" fontSize="15" fontWeight="700" fontFamily="Manrope, sans-serif">
                z
              </text>
              <text x="139" y="29" fill="#8b7355" fontSize="11" fontWeight="700" fontFamily="Manrope, sans-serif" opacity="0.75">
                z
              </text>
            </g>
          )}

          {(meta.key === 'great' || meta.key === 'good') && (
            <g>
              <path
                d="M36 42 L39 49 L46 52 L39 55 L36 62 L33 55 L26 52 L33 49 Z"
                fill="#f0c259"
                className="animate-sparkle"
              />
              <path
                d="M144 36 L146 41 L151 43 L146 45 L144 50 L142 45 L137 43 L142 41 Z"
                fill={meta.key === 'great' ? '#3da879' : '#f0c259'}
                className="animate-sparkle"
                style={{ animationDelay: '0.7s' }}
              />
            </g>
          )}

          {/* Wagging / resting tail */}
          <path
            d={
              petKind === 'cat'
                ? 'M128 118 C154 114 157 86 144 82'
                : 'M126 116 C146 106 146 88 134 90 C128 91 128 101 122 108'
            }
            fill="none"
            stroke={pal.body}
            strokeWidth={petKind === 'cat' ? '10' : '11'}
            strokeLinecap="round"
          />
          <path
            d={
              petKind === 'cat'
                ? 'M128 118 C154 114 157 86 144 82'
                : 'M126 116 C146 106 146 88 134 90 C128 91 128 101 122 108'
            }
            fill="none"
            stroke={pal.outline}
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Ears */}
          {petKind === 'cat' ? (
            <>
              <g transform={earsDrooped ? 'rotate(-16 58 68)' : undefined}>
                <path d="M52 72 L46 40 L76 58 Z" fill={pal.body} stroke={pal.outline} strokeWidth="3" strokeLinejoin="round" />
                <path d="M55 66 L52 48 L69 59 Z" fill={pal.earInner} />
              </g>
              <g transform={earsDrooped ? 'rotate(16 122 68)' : undefined}>
                <path d="M128 72 L134 40 L104 58 Z" fill={pal.body} stroke={pal.outline} strokeWidth="3" strokeLinejoin="round" />
                <path d="M125 66 L128 48 L111 59 Z" fill={pal.earInner} />
              </g>
            </>
          ) : (
            <>
              <g transform={earsDrooped ? 'rotate(-28 56 68)' : undefined}>
                <path d="M46 72 C42 46 58 38 74 56 Z" fill={pal.body} stroke={pal.outline} strokeWidth="3" strokeLinejoin="round" />
                <path d="M52 67 C50 51 60 47 68 57 Z" fill={pal.earInner} />
              </g>
              <g transform={earsDrooped ? 'rotate(28 124 68)' : undefined}>
                <path d="M134 72 C138 46 122 38 106 56 Z" fill={pal.body} stroke={pal.outline} strokeWidth="3" strokeLinejoin="round" />
                <path d="M128 67 C130 51 120 47 112 57 Z" fill={pal.earInner} />
              </g>
            </>
          )}

          {/* Soft chubby body */}
          <ellipse cx="90" cy="112" rx="44" ry="30" fill={pal.body} stroke={pal.outline} strokeWidth="3" />
          <ellipse cx="90" cy="118" rx="26" ry="18" fill={pal.belly} />

          {/* Tiny paws */}
          <ellipse cx="68" cy="136" rx="11" ry="6.5" fill={pal.belly} stroke={pal.outline} strokeWidth="2.5" />
          <ellipse cx="112" cy="136" rx="11" ry="6.5" fill={pal.belly} stroke={pal.outline} strokeWidth="2.5" />

          {/* Head */}
          <ellipse
            cx="90"
            cy={meta.key === 'bad' ? '82' : '78'}
            rx="46"
            ry="37"
            fill={pal.body}
            stroke={pal.outline}
            strokeWidth="3"
          />

          {/* Muzzle / cream cheeks patch */}
          {petKind === 'shiba' ? (
            <path
              d="M52 88 C52 72 72 70 90 79 C108 70 128 72 128 88 C128 106 112 112 90 112 C68 112 52 106 52 88 Z"
              fill={pal.belly}
            />
          ) : (
            <ellipse cx="90" cy="92" rx="26" ry="16" fill={pal.belly} opacity="0.92" />
          )}

          {/* Rosy cheeks */}
          <ellipse cx="63" cy={meta.key === 'bad' ? '92' : '89'} rx="8" ry="4.5" fill={pal.cheek} />
          <ellipse cx="117" cy={meta.key === 'bad' ? '92' : '89'} rx="8" ry="4.5" fill={pal.cheek} />

          {/* Eyes based on sleep mood */}
          {meta.key === 'great' ? (
            // Happy joyful curved smiling eyes
            <g stroke={pal.eye} strokeWidth="3.2" strokeLinecap="round" fill="none">
              <path d="M64 78 Q71 69 78 78" />
              <path d="M102 78 Q109 69 116 78" />
            </g>
          ) : meta.key === 'good' || meta.key === 'none' ? (
            // Bright blinking eyes with sparkles
            <g className="animate-blink">
              <circle cx="71" cy="77" r="5.5" fill={pal.eye} />
              <circle cx="109" cy="77" r="5.5" fill={pal.eye} />
              <circle cx="69.2" cy="75" r="2" fill="#fff" />
              <circle cx="107.2" cy="75" r="2" fill="#fff" />
            </g>
          ) : meta.key === 'tired' ? (
            // Half-closed sleepy eyelids (unsmiling, drowsy)
            <g>
              <path d="M63 77 Q71 81 79 77" fill="none" stroke={pal.eye} strokeWidth="3" strokeLinecap="round" />
              <path d="M101 77 Q109 81 117 77" fill="none" stroke={pal.eye} strokeWidth="3" strokeLinecap="round" />
              <circle cx="71" cy="80.5" r="2.2" fill={pal.eye} opacity="0.65" />
              <circle cx="109" cy="80.5" r="2.2" fill={pal.eye} opacity="0.65" />
              {/* Sleepy brow line */}
              <path d="M64 71 L76 73" stroke={pal.outline} strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
              <path d="M116 71 L104 73" stroke={pal.outline} strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
            </g>
          ) : (
            // Bad (<6h): gloomy tired drooping eyes & sad eyebrows
            <g>
              <ellipse cx="71" cy="84" rx="5.2" ry="4.4" fill={pal.eye} />
              <ellipse cx="109" cy="84" rx="5.2" ry="4.4" fill={pal.eye} />
              <circle cx="71" cy="84.6" r="2.4" fill="#181a20" />
              <circle cx="109" cy="84.6" r="2.4" fill="#181a20" />
              <path d="M61 74 L77 78" stroke="#8d93a1" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M119 74 L103 78" stroke="#8d93a1" strokeWidth="2.6" strokeLinecap="round" />
              {/* Under-eye dark circles */}
              <path d="M66 91 Q71 93 76 91" fill="none" stroke="#111317" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
              <path d="M104 91 Q109 93 114 91" fill="none" stroke="#111317" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
            </g>
          )}

          {/* Nose */}
          <ellipse cx="90" cy={meta.key === 'bad' ? '92' : '88'} rx="5" ry="3.4" fill={pal.nose} />

          {/* Mouth expression strictly matching sleep quality */}
          {meta.key === 'great' ? (
            <path d="M78 96 Q90 109 102 96 Z" fill="#e07b82" stroke={pal.outline} strokeWidth="2.2" strokeLinejoin="round" />
          ) : meta.key === 'good' ? (
            <path d="M79 95 Q85 102 90 95 Q95 102 101 95" fill="none" stroke={pal.outline} strokeWidth="2.6" strokeLinecap="round" />
          ) : meta.key === 'none' ? (
            <path d="M84 96 Q90 99 96 96" fill="none" stroke={pal.outline} strokeWidth="2.2" strokeLinecap="round" />
          ) : meta.key === 'tired' ? (
            // Unsmiling flat/sleepy wave
            <path d="M81 97 Q86 94 90 97 Q94 100 99 97" fill="none" stroke={pal.outline} strokeWidth="2.4" strokeLinecap="round" />
          ) : (
            // Gloomy frown
            <path d="M79 103 Q90 95 101 103" fill="none" stroke="#9aa0ae" strokeWidth="2.6" strokeLinecap="round" />
          )}

          {/* Tiny cat whiskers */}
          {petKind === 'cat' && (
            <g stroke={pal.outline} strokeWidth="1.6" strokeLinecap="round" opacity="0.45">
              <line x1="48" y1="86" x2="62" y2="88" />
              <line x1="46" y1="93" x2="61" y2="93" />
              <line x1="132" y1="86" x2="118" y2="88" />
              <line x1="134" y1="93" x2="119" y2="93" />
            </g>
          )}
        </svg>
      </button>

      {/* Mood verdict + sleep duration */}
      <div className="text-center">
        <div
          className="font-display text-lg font-bold tracking-tight"
          style={{ color: meta.key === 'bad' ? meta.accentColor : meta.accentColor }}
        >
          {meta.label}
        </div>
        <div className="mt-0.5 text-xs text-[var(--app-ink-muted)] tabular-nums">
          {detailLine}
        </div>
        <div className="mt-0.5 text-[11px] text-[var(--app-ink-muted)]">
          {meta.shortHint}
        </div>
      </div>
    </div>
  );
};
