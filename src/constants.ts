import type { AvailabilityStatus, BucketCategory, CareSeason, MoodKey, NudgeKey, PetKind, ScheduleCategory } from './types';

export const PET_ASSETS: Record<PetKind, { label: string; image: string; defaultName: string; hint: string; cropClass: string }> = {
  shiba: {
    label: 'Сіба Морі',
    image: '/src/assets/images/pet_shiba_avatar_1797726741660.jpg',
    defaultName: 'Морі',
    hint: 'Спокійний і теплий',
    cropClass: 'scale-[1.42] object-[50%_54%]',
  },
  cat: {
    label: 'Котик Юна',
    image: '/src/assets/images/pet_cat_avatar_1797726742348.jpg',
    defaultName: 'Юна',
    hint: 'Тиха й уважна',
    cropClass: 'scale-[1.12] object-[50%_46%]',
  },
};

export interface WallpaperPreset {
  id: string;
  label: string;
  kind: 'image' | 'gradient';
  src?: string;
  gradient?: string;
  preferredMode: 'light' | 'dark';
  accentHex: string;
  bgHex: string;
  note: string;
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'sunlit-linen',
    label: 'Ранковий льон',
    kind: 'image',
    src: '/src/assets/images/bg_sunlit_linen_1797726746328.jpg',
    preferredMode: 'light',
    accentHex: '#5c6b58',
    bgHex: '#efece6',
    note: 'Тепле світло й спокій',
  },
  {
    id: 'misty-dusk',
    label: 'Тихий присмерк',
    kind: 'image',
    src: '/src/assets/images/bg_misty_dusk_1797726744795.jpg',
    preferredMode: 'dark',
    accentHex: '#e3a592',
    bgHex: '#232833',
    note: 'Сутінки над пагорбами',
  },
  {
    id: 'midnight-matcha',
    label: 'Дощ за вікном',
    kind: 'image',
    src: '/src/assets/images/bg_midnight_matcha_1797726746563.jpg',
    preferredMode: 'dark',
    accentHex: '#92b6a4',
    bgHex: '#131d19',
    note: 'Вечірній лоу-фай настрій',
  },
  {
    id: 'peach-morning',
    label: 'Світанок біля моря',
    kind: 'image',
    src: '/src/assets/images/bg_peach_morning_1797726746686.jpg',
    preferredMode: 'light',
    accentHex: '#4f7582',
    bgHex: '#f5efe9',
    note: 'Пастельний туман і сонце',
  },
  {
    id: 'sage-mist',
    label: 'Шавлія і камінь',
    kind: 'gradient',
    gradient: 'linear-gradient(145deg, #e7ece7 0%, #d8e1db 48%, #e9e4db 100%)',
    preferredMode: 'light',
    accentHex: '#3f6256',
    bgHex: '#e4e9e4',
    note: 'Світлий мінімалізм',
  },
  {
    id: 'slate-velvet',
    label: 'Нічний сланець',
    kind: 'gradient',
    gradient: 'linear-gradient(155deg, #1b222c 0%, #262b38 52%, #1d2729 100%)',
    preferredMode: 'dark',
    accentHex: '#9fb4cf',
    bgHex: '#1b222c',
    note: 'Глибокий спокійний тон',
  },
  {
    id: 'rose-quartz',
    label: 'Теплий пил',
    kind: 'gradient',
    gradient: 'linear-gradient(145deg, #f5ebe8 0%, #ecdcd6 50%, #e4e3ea 100%)',
    preferredMode: 'light',
    accentHex: '#8d5d5f',
    bgHex: '#f1e6e2',
    note: 'Мʼяка пудрова гама',
  },
];

export const STATUS_OPTIONS: Array<{
  key: AvailabilityStatus;
  label: string;
  short: string;
  dotColor: string;
  description: string;
}> = [
  { key: 'free', label: 'Вільно', short: 'Вільна', dotColor: '#4c8c6f', description: 'Можна писати й дзвонити' },
  { key: 'school', label: 'Зайнята в школі', short: 'У школі', dotColor: '#b9894a', description: 'На уроках або парах — відповім на перерві' },
  { key: 'talk', label: 'Хочу поговорити', short: 'На звʼязку', dotColor: '#5a7ea8', description: 'Чекаю на повідомлення' },
  { key: 'busy', label: 'Зайнятий', short: 'Зайнятий', dotColor: '#c07a4f', description: 'Відповім трохи пізніше' },
  { key: 'commute', label: 'У дорозі', short: 'У дорозі', dotColor: '#7a759c', description: 'На ходу або в транспорті' },
  { key: 'sleep', label: 'Спить', short: 'Спить', dotColor: '#66757f', description: 'Тихий режим відпочинку' },
  { key: 'offended', label: 'Я образилася', short: 'Образилась', dotColor: '#b85a6a', description: 'Можна додати причину, щоб друг підтримав' },
];

export const PET_STATUS_VISUALS: Record<
  AvailabilityStatus,
  { badge: string; bubble: string; moodClass: string; tint: string }
> = {
  free: {
    badge: 'Поруч',
    bubble: 'Вільна — готова до розмов і фільмів',
    moodClass: 'animate-gentle-bob',
    tint: '#4c8c6f',
  },
  school: {
    badge: 'Навчання',
    bubble: 'Зосереджено вчиться за партою',
    moodClass: '',
    tint: '#b9894a',
  },
  talk: {
    badge: 'Кличе',
    bubble: 'Нетерпляче виглядає повідомлення',
    moodClass: 'animate-gentle-bob',
    tint: '#5a7ea8',
  },
  busy: {
    badge: 'У справах',
    bubble: 'Зайнята справами, але скоро повернеться',
    moodClass: '',
    tint: '#c07a4f',
  },
  commute: {
    badge: 'У дорозі',
    bubble: 'Дивиться у вікно в дорозі',
    moodClass: 'animate-gentle-bob',
    tint: '#7a759c',
  },
  sleep: {
    badge: 'Спить',
    bubble: 'Згорнулась клубочком і тихенько сопе',
    moodClass: 'opacity-90',
    tint: '#66757f',
  },
  offended: {
    badge: 'Образа',
    bubble: 'Трошки надула щічки й чекає теплих слів',
    moodClass: '',
    tint: '#b85a6a',
  },
};

export const SCHEDULE_CATEGORIES: Record<ScheduleCategory, { label: string; emoji: string; color: string }> = {
  school: { label: 'Школа / пари', emoji: '📚', color: '#b9894a' },
  extra: { label: 'Додаткова', emoji: '✏️', color: '#7a759c' },
  study: { label: 'Домашка', emoji: '🧠', color: '#5a7ea8' },
  sport: { label: 'Спорт / гурток', emoji: '🏃', color: '#4c8c6f' },
  other: { label: 'Інше', emoji: '📌', color: '#9a7b6e' },
};

export const WEEKDAYS_SHORT: Array<{ day: number; label: string; full: string }> = [
  { day: 1, label: 'Пн', full: 'Понеділок' },
  { day: 2, label: 'Вт', full: 'Вівторок' },
  { day: 3, label: 'Ср', full: 'Середа' },
  { day: 4, label: 'Чт', full: 'Четвер' },
  { day: 5, label: 'Пт', full: 'Пʼятниця' },
  { day: 6, label: 'Сб', full: 'Субота' },
  { day: 7, label: 'Нд', full: 'Неділя' },
];

export function getCurrentSeason(date = new Date()): Exclude<CareSeason, 'any'> {
  const m = date.getMonth() + 1;
  if (m === 12 || m === 1 || m === 2) return 'winter';
  if (m >= 3 && m <= 5) return 'spring';
  if (m >= 6 && m <= 8) return 'summer';
  return 'autumn';
}

export const SEASON_LABELS: Record<Exclude<CareSeason, 'any'>, { label: string; emoji: string }> = {
  winter: { label: 'Зима', emoji: '❄️' },
  spring: { label: 'Весна', emoji: '🌸' },
  summer: { label: 'Літо', emoji: '☀️' },
  autumn: { label: 'Осінь', emoji: '🍂' },
};

export const CARE_SUGGESTIONS: Array<{
  id: string;
  emoji: string;
  text: string;
  season: CareSeason;
}> = [
  // Winter
  { id: 'w1', emoji: '🧢', text: 'Одягни шапку, сьогодні холодно!', season: 'winter' },
  { id: 'w2', emoji: '🧣', text: 'Не мерзни, візьми теплий шарф і рукавички', season: 'winter' },
  { id: 'w3', emoji: '☕', text: 'Випий теплого чаю й погрійся', season: 'winter' },
  // Spring
  { id: 'sp1', emoji: '🧥', text: 'Одягнись тепліше — вітер оманливий', season: 'spring' },
  { id: 'sp2', emoji: '☂️', text: 'Не забудь парасольку про всяк випадок', season: 'spring' },
  { id: 'sp3', emoji: '🌼', text: 'Вийди подихати свіжим повітрям хоча б на 10 хв', season: 'spring' },
  // Summer
  { id: 'su1', emoji: '🧢', text: 'Не забудь про головний убір на сонці!', season: 'summer' },
  { id: 'su2', emoji: '💧', text: 'Пий більше води, сьогодні спекотно', season: 'summer' },
  { id: 'su3', emoji: '🧴', text: 'Не забудь SPF перед виходом на вулицю', season: 'summer' },
  // Autumn
  { id: 'au1', emoji: '🧣', text: 'Одягнись тепліше, надворі вже прохолодно', season: 'autumn' },
  { id: 'au2', emoji: '☂️', text: 'Візьми парасольку, може піти дощ', season: 'autumn' },
  { id: 'au3', emoji: '🍵', text: 'Завари собі чогось теплого на вечір', season: 'autumn' },
  // Everyday / any season
  { id: 'any1', emoji: '🍽️', text: 'Поїж обовʼязково, не сиди голодним(-ою)!', season: 'any' },
  { id: 'any2', emoji: '📚', text: 'Не забудь про домашнє завдання', season: 'any' },
  { id: 'any3', emoji: '🌙', text: 'Лягай скоріше спати, відпочинь', season: 'any' },
  { id: 'any4', emoji: '📵', text: 'Не сиди довго в телефоні, дай очам спокій', season: 'any' },
];

export const NUDGE_OPTIONS: Array<{
  key: NudgeKey;
  emoji: string;
  label: string;
  message: string;
  petReply: string;
}> = [
  { key: 'miss', emoji: '🫶', label: 'Сумую', message: 'Сумую за тобою прямо зараз', petReply: 'Притулилась ближче й сумує разом' },
  { key: 'attention', emoji: '👀', label: 'Мало уваги', message: 'Трошки бракує твоєї уваги сьогодні', petReply: 'Тихо тягнеться лапкою по увагу' },
  { key: 'hug', emoji: '🤍', label: 'Обнімаю', message: 'Надсилаю теплі обійми', petReply: 'Обіймає мʼякенько й гріється поруч' },
  { key: 'thinking', emoji: '☁️', label: 'Думаю про тебе', message: 'Щойно подумалось про тебе', petReply: 'Замислено дивиться у вікно' },
  { key: 'photo', emoji: '📸', label: 'Скинь фотку', message: 'Покажи, що зараз навколо тебе', petReply: 'Цікаво виглядає — чекає на фото' },
  { key: 'call', emoji: '🎧', label: 'Зідзвонимось?', message: 'Є хвилина на коротку розмову?', petReply: 'Вдягла навушники й чекає на дзвінок' },
];

export const MOOD_OPTIONS: Array<{
  key: MoodKey;
  label: string;
  color: string;
  darkColor: string;
  emoji: string;
}> = [
  { key: 'calm', label: 'Спокій', color: '#87a89a', darkColor: '#6d9483', emoji: '🌿' },
  { key: 'joy', label: 'Радість', color: '#e2bd73', darkColor: '#c9a152', emoji: '☀️' },
  { key: 'warm', label: 'Тепло', color: '#d99a86', darkColor: '#c4816b', emoji: '☕' },
  { key: 'inspired', label: 'Натхнення', color: '#8fa3c4', darkColor: '#738ab0', emoji: '✨' },
  { key: 'tired', label: 'Втома', color: '#a59e97', darkColor: '#888078', emoji: '🌙' },
  { key: 'anxious', label: 'Тривога', color: '#c08b8d', darkColor: '#a87073', emoji: '🫧' },
  { key: 'sad', label: 'Сум', color: '#7d8fa1', darkColor: '#65778a', emoji: '🌧️' },
];

export const BUCKET_CATEGORIES: Record<BucketCategory, { label: string; emoji: string }> = {
  movie: { label: 'Фільм', emoji: '🎬' },
  music: { label: 'Музика', emoji: '🎵' },
  plan: { label: 'План', emoji: '📍' },
  talk: { label: 'Ідея', emoji: '💬' },
};

export interface AmbientTrack {
  id: string;
  title: string;
  subtitle: string;
  durationSec: number;
  bpmLabel: string;
  rootFreqs: number[];
  noiseLevel: number;
  moodColor: string;
}

export const AMBIENT_TRACKS: AmbientTrack[] = [
  {
    id: 'rainy-loft',
    title: 'Дощовий лофт',
    subtitle: 'Теплі акорди й тихий дощ за склом',
    durationSec: 240,
    bpmLabel: '72 BPM',
    rootFreqs: [220, 261.63, 329.63, 392.0],
    noiseLevel: 0.032,
    moodColor: '#7ea296',
  },
  {
    id: 'midnight-rhodes',
    title: 'Нічне піаніно',
    subtitle: 'Повільний вечірній ембієнт для розмов',
    durationSec: 210,
    bpmLabel: '64 BPM',
    rootFreqs: [196, 246.94, 293.66, 369.99],
    noiseLevel: 0.015,
    moodColor: '#8f9ebe',
  },
  {
    id: 'sea-breeze',
    title: 'Ранкове узбережжя',
    subtitle: 'Мʼякий шум хвиль і світлі гармонії',
    durationSec: 260,
    bpmLabel: '58 BPM',
    rootFreqs: [174.61, 220, 261.63, 329.63],
    noiseLevel: 0.042,
    moodColor: '#d3a592',
  },
  {
    id: 'morning-tea',
    title: 'Теплий чай',
    subtitle: 'Ненавʼязлива мелодія для фокусу',
    durationSec: 195,
    bpmLabel: '76 BPM',
    rootFreqs: [261.63, 311.13, 392.0, 466.16],
    noiseLevel: 0.01,
    moodColor: '#c9ad76',
  },
];

export const COMMON_TIMEZONES = [
  { value: 'Europe/Kyiv', label: 'Київ (EET)' },
  { value: 'Europe/Warsaw', label: 'Варшава (CET)' },
  { value: 'Europe/Berlin', label: 'Берлін (CET)' },
  { value: 'Europe/Prague', label: 'Прага (CET)' },
  { value: 'Europe/London', label: 'Лондон (GMT)' },
  { value: 'Europe/Lisbon', label: 'Лісабон (WET)' },
  { value: 'America/New_York', label: 'Нью-Йорк (EST)' },
  { value: 'America/Toronto', label: 'Торонто (EST)' },
];

export function formatRelativeTime(ts: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'щойно';
  if (diffMin < 60) return `${diffMin} хв тому`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `${h} год тому`;
  const d = Math.floor(h / 24);
  return `${d} дн тому`;
}

export function formatClock(timezone: string, nowMs: number): string {
  try {
    return new Intl.DateTimeFormat('uk-UA', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timezone || 'Europe/Kyiv',
    }).format(new Date(nowMs));
  } catch {
    return new Intl.DateTimeFormat('uk-UA', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(nowMs));
  }
}

export function formatDurationHours(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h} год ${String(m).padStart(2, '0')} хв`;
}
