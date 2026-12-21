import { useCallback, useEffect, useState } from 'react';
import type { AppLanguage, AvailabilityStatus, MemberGender } from '../types';

const LANG_STORAGE_KEY = 'poruch_lang_v1';

export const LANGUAGE_OPTIONS: Array<{
  code: AppLanguage;
  label: string;
  short: string;
  flag: string;
}> = [
  { code: 'uk', label: 'Українська', short: 'UK', flag: '🇺🇦' },
  { code: 'ru', label: 'Русский', short: 'RU', flag: '🇷🇺' },
  { code: 'en', label: 'English', short: 'EN', flag: '🇬🇧' },
  { code: 'pl', label: 'Polski', short: 'PL', flag: '🇵🇱' },
];

export function readSavedLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'uk' || saved === 'ru' || saved === 'en' || saved === 'pl') return saved;
  } catch {
    // ignore
  }
  return 'uk';
}

export function saveLanguage(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  } catch {
    // ignore
  }
}

export function useAppLanguage() {
  const [lang, setLangState] = useState<AppLanguage>(() => readSavedLanguage());

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    saveLanguage(next);
  }, []);

  return { lang, setLang };
}

export function getGenderLabel(gender: MemberGender, lang: AppLanguage): string {
  const map: Record<AppLanguage, Record<MemberGender, string>> = {
    uk: { female: 'Дівчинка', male: 'Хлопчик' },
    ru: { female: 'Девочка', male: 'Мальчик' },
    en: { female: 'Girl', male: 'Boy' },
    pl: { female: 'Dziewczyna', male: 'Chłopak' },
  };
  return map[lang][gender];
}

export function getLocalizedStatusShort(
  status: AvailabilityStatus,
  lang: AppLanguage,
  gender?: MemberGender
): string {
  const isMale = gender === 'male';
  switch (lang) {
    case 'ru':
      return {
        free: isMale ? 'Свободен' : 'Свободна',
        school: isMale ? 'В школе' : 'В школе',
        talk: 'На связи',
        busy: isMale ? 'Занят' : 'Занята',
        commute: 'В дороге',
        sleep: 'Спит',
        offended: isMale ? 'Я обиделся' : 'Я обиделась',
      }[status];
    case 'en':
      return {
        free: 'Free',
        school: 'At school',
        talk: 'Want to chat',
        busy: 'Busy',
        commute: 'Commuting',
        sleep: 'Sleeping',
        offended: 'Upset',
      }[status];
    case 'pl':
      return {
        free: isMale ? 'Wolny' : 'Wolna',
        school: 'W szkole',
        talk: 'Chętnie pogadam',
        busy: isMale ? 'Zajęty' : 'Zajęta',
        commute: 'W drodze',
        sleep: 'Śpi',
        offended: isMale ? 'Obraziłem się' : 'Obraziłam się',
      }[status];
    default:
      return {
        free: isMale ? 'Вільний' : 'Вільна',
        school: isMale ? 'У школі' : 'У школі',
        talk: 'На звʼязку',
        busy: isMale ? 'Зайнятий' : 'Зайнята',
        commute: 'У дорозі',
        sleep: 'Спить',
        offended: isMale ? 'Я образився' : 'Я образилася',
      }[status];
  }
}

export const TRANSLATIONS = {
  uk: {
    navHome: 'Головна',
    navChat: 'Чат',
    navTogether: 'Разом',
    navMood: 'Настрій',
    navSleep: 'Сон',
    navPlans: 'Плани',
    navIdeas: 'Ідеї',
    themeBtn: 'Фон',
    downloadBtn: 'Завантажити',
    waitingPair: 'Очікуємо, поки приєднається пара',
    offlineBanner: 'Немає інтернету — повідомлення збережуться й надішлються при підключенні',
    offlineSim: 'Тест без інтернету',
    pendingQueue: 'у черзі',
    chooseLang: 'Мова застосунку',
    chooseGender: 'Хто ти?',
    createPair: 'Створити код',
    joinPair: 'Є код від друга',
    welcomeTitle: 'Давай знайомитись',
    welcomeSub: 'Обери мову, стать і вкажи дані. Для пари потрібен твій унікальний код запрошення.',
    joinSub: 'Введи код друга, щоб зʼєднатись у спільному просторі для двох.',
    friendCodeLabel: 'Код запрошення від друга',
    nameLabel: 'Як тебе звати?',
    cityLabel: 'Твоє місто',
    tzLabel: 'Часовий пояс',
    bdayLabel: 'Дата народження',
    bdayHint: 'За місяць до твого дня народження нагадаємо скласти чек-лист подарунків для друга',
    nextBtn: 'Далі',
    backBtn: 'Назад',
    skipBtn: 'Пропустити',
    saveChanges: 'Зберегти зміни',
    inviteWaitingTitle: 'Запроси друга, щоб відкрити все разом',
    inviteBtn: 'Запросити друга',
    copyCodeBtn: 'Скопіювати код',
    copyLinkBtn: 'Посилання',
    haveCodeBtn: 'У мене є код від друга',
    copied: 'Скопійовано',
    bdayMineSoonPrefix: 'До твого дня народження —',
    bdayToday: 'З днем народження!',
    bdayMineHint: 'Склади чек-лист подарунків, щоб друг міг обрати сюрприз.',
    bdayMakeList: 'Скласти чек-лист',
    bdayFriendSoonPrefix: 'Скоро день народження у',
    bdayFriendOpen: 'Відкрити вішліст',
    profileTitle: 'Профіль і кімната',
    appLangLabel: 'Мова застосунку',
    genderLabel: 'Стать',
  },
  ru: {
    navHome: 'Главная',
    navChat: 'Чат',
    navTogether: 'Вместе',
    navMood: 'Настроение',
    navSleep: 'Сон',
    navPlans: 'Планы',
    navIdeas: 'Идеи',
    themeBtn: 'Фон',
    downloadBtn: 'Скачать',
    waitingPair: 'Ждём, пока присоединится пара',
    offlineBanner: 'Нет интернета — сообщения сохранятся и отправятся при подключении',
    offlineSim: 'Тест без интернета',
    pendingQueue: 'в очереди',
    chooseLang: 'Язык приложения',
    chooseGender: 'Кто ты?',
    createPair: 'Создать код',
    joinPair: 'Есть код от друга',
    welcomeTitle: 'Давай знакомиться',
    welcomeSub: 'Выбери язык, пол и укажи данные. Для пары понадобится твой уникальный код приглашения.',
    joinSub: 'Введи код друга, чтобы соединиться в общем пространстве для двоих.',
    friendCodeLabel: 'Код приглашения от друга',
    nameLabel: 'Как тебя зовут?',
    cityLabel: 'Твой город',
    tzLabel: 'Часовой пояс',
    bdayLabel: 'Дата рождения',
    bdayHint: 'За месяц до дня рождения напомним составить чек-лист подарков для друга',
    nextBtn: 'Далее',
    backBtn: 'Назад',
    skipBtn: 'Пропустить',
    saveChanges: 'Сохранить изменения',
    inviteWaitingTitle: 'Пригласи друга, чтобы открыть всё вместе',
    inviteBtn: 'Пригласить друга',
    copyCodeBtn: 'Скопировать код',
    copyLinkBtn: 'Ссылка',
    haveCodeBtn: 'У меня есть код от друга',
    copied: 'Скопировано',
    bdayMineSoonPrefix: 'До твоего дня рождения —',
    bdayToday: 'С днём рождения!',
    bdayMineHint: 'Составь чек-лист подарков, чтобы друг мог выбрать сюрприз.',
    bdayMakeList: 'Составить чек-лист',
    bdayFriendSoonPrefix: 'Скоро день рождения у',
    bdayFriendOpen: 'Открыть вишлист',
    profileTitle: 'Профиль и комната',
    appLangLabel: 'Язык приложения',
    genderLabel: 'Пол',
  },
  en: {
    navHome: 'Home',
    navChat: 'Chat',
    navTogether: 'Together',
    navMood: 'Mood',
    navSleep: 'Sleep',
    navPlans: 'Plans',
    navIdeas: 'Ideas',
    themeBtn: 'Theme',
    downloadBtn: 'Install',
    waitingPair: 'Waiting for your friend to join',
    offlineBanner: 'Offline — messages are queued and will send when reconnected',
    offlineSim: 'Offline test',
    pendingQueue: 'queued',
    chooseLang: 'App language',
    chooseGender: 'Who are you?',
    createPair: 'Create code',
    joinPair: 'Have friend code',
    welcomeTitle: 'Let’s get to know you',
    welcomeSub: 'Pick your language, gender, and profile info. You will get a unique invite code for your pair.',
    joinSub: 'Enter your friend’s code to connect into your shared space for two.',
    friendCodeLabel: 'Friend’s invite code',
    nameLabel: 'What is your name?',
    cityLabel: 'Your city',
    tzLabel: 'Time zone',
    bdayLabel: 'Birthday',
    bdayHint: 'A month before your birthday we will remind you to make a gift wishlist',
    nextBtn: 'Next',
    backBtn: 'Back',
    skipBtn: 'Skip',
    saveChanges: 'Save changes',
    inviteWaitingTitle: 'Invite your friend to unlock everything together',
    inviteBtn: 'Invite friend',
    copyCodeBtn: 'Copy code',
    copyLinkBtn: 'Copy link',
    haveCodeBtn: 'I have a friend’s code',
    copied: 'Copied',
    bdayMineSoonPrefix: 'Your birthday is in',
    bdayToday: 'Happy birthday!',
    bdayMineHint: 'Make a gift checklist so your friend can choose a surprise.',
    bdayMakeList: 'Create wishlist',
    bdayFriendSoonPrefix: 'Upcoming birthday for',
    bdayFriendOpen: 'Open wishlist',
    profileTitle: 'Profile & room',
    appLangLabel: 'App language',
    genderLabel: 'Gender',
  },
  pl: {
    navHome: 'Start',
    navChat: 'Czat',
    navTogether: 'Razem',
    navMood: 'Nastrój',
    navSleep: 'Sen',
    navPlans: 'Plany',
    navIdeas: 'Pomysły',
    themeBtn: 'Tło',
    downloadBtn: 'Pobierz',
    waitingPair: 'Czekamy, aż dołączy Twoja para',
    offlineBanner: 'Brak internetu — wiadomości zapiszą się i wyślą po połączeniu',
    offlineSim: 'Test offline',
    pendingQueue: 'w kolejce',
    chooseLang: 'Język aplikacji',
    chooseGender: 'Kim jesteś?',
    createPair: 'Utwórz kod',
    joinPair: 'Mam kod znajomego',
    welcomeTitle: 'Poznajmy się',
    welcomeSub: 'Wybierz język, płeć i wpisz swoje dane. Otrzymasz unikalny kod zaproszenia.',
    joinSub: 'Wpisz kod znajomego, aby połączyć się we wspólnej przestrzeni dla dwojga.',
    friendCodeLabel: 'Kod zaproszenia od znajomego',
    nameLabel: 'Jak masz na imię?',
    cityLabel: 'Twoje miasto',
    tzLabel: 'Strefa czasowa',
    bdayLabel: 'Data urodzenia',
    bdayHint: 'Miesiąc przed urodzinami przypomnimy o liście prezentów dla znajomego',
    nextBtn: 'Dalej',
    backBtn: 'Wstecz',
    skipBtn: 'Pomiń',
    saveChanges: 'Zapisz zmiany',
    inviteWaitingTitle: 'Zaproś znajomego, aby odblokować wszystko razem',
    inviteBtn: 'Zaproś znajomego',
    copyCodeBtn: 'Kopiuj kod',
    copyLinkBtn: 'Link',
    haveCodeBtn: 'Mam kod od znajomego',
    copied: 'Skopiowano',
    bdayMineSoonPrefix: 'Do Twoich urodzin —',
    bdayToday: 'Wszystkiego najlepszego!',
    bdayMineHint: 'Stwórz listę prezentów, aby znajomy mógł wybrać niespodziankę.',
    bdayMakeList: 'Stwórz listę',
    bdayFriendSoonPrefix: 'Wkrótce urodziny:',
    bdayFriendOpen: 'Otwórz listę',
    profileTitle: 'Profil i pokój',
    appLangLabel: 'Język aplikacji',
    genderLabel: 'Płeć',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.uk;

export function tr(lang: AppLanguage, key: TranslationKey): string {
  return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.uk[key];
}
