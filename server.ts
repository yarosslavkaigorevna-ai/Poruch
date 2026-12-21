import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  ClientEvent,
  MemberId,
  RoomState,
  ServerEvent,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production' || fs.existsSync(path.join(__dirname, 'dist', 'index.html'));
const DATA_DIR = path.join(__dirname, '.data');
const DATA_FILE = path.join(DATA_DIR, 'rooms.json');

function sanitizeRoomId(raw: string): string {
  const cleaned = String(raw || 'PORUCH')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 16);
  return cleaned || 'PORUCH';
}

function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 3; i++) part1 += alphabet[Math.floor(Math.random() * alphabet.length)];
  for (let i = 0; i < 3; i++) part2 += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${part1}-${part2}`;
}

function sanitizeBirthday(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

function sanitizeGender(raw: unknown): 'female' | 'male' | undefined {
  if (raw === 'female' || raw === 'male') return raw;
  return undefined;
}

function makeFreshPairRoom(
  roomId: string,
  creator: { name?: string; city?: string; timezone?: string; birthday?: string; gender?: 'female' | 'male'; petName?: string; petKind?: 'shiba' | 'cat' }
): RoomState {
  const now = Date.now();
  const base = makeDefaultRoom(roomId);
  base.joinedSlots = ['a'];
  base.messages = [];
  base.moods = [];
  base.sleepLogs = [];
  base.playlist = [];
  base.dailySongs = [];
  base.schedule = [];
  base.careNotes = [];
  base.drawing = { dataUrl: null, updatedBy: null, updatedAt: 0 };
  base.wishlist = [];
  base.members.a = {
    ...base.members.a,
    name: clampStr(creator.name, 28) || 'Учасник 1',
    city: clampStr(creator.city, 40) || 'Київ',
    timezone: clampStr(creator.timezone, 50) || 'Europe/Kyiv',
    birthday: sanitizeBirthday(creator.birthday),
    gender: sanitizeGender(creator.gender),
    petName: clampStr(creator.petName, 24) || 'Морі',
    petKind: creator.petKind === 'cat' ? 'cat' : 'shiba',
    status: 'free',
    statusNote: 'Чекаю, поки приєднається друг',
    lastSeen: now,
    lastActivityAt: now,
    online: false,
  };
  base.members.b = {
    ...base.members.b,
    name: 'Друг',
    petName: 'Юна',
    petKind: creator.petKind === 'cat' ? 'shiba' : 'cat',
    status: 'free',
    statusNote: 'Ще не приєднався(-лась)',
    online: false,
  };
  return base;
}

function makeDefaultRoom(roomId: string): RoomState {
  const now = Date.now();
  const hour = 3600 * 1000;
  const day = 24 * hour;

  const sleepAt = (daysAgo: number, bedHour: number, bedMin: number, durHours: number) => {
    const wakeDate = new Date(now - daysAgo * day);
    wakeDate.setHours(Math.floor(bedHour + durHours) % 24, (bedMin + Math.round((durHours % 1) * 60)) % 60, 0, 0);
    const wakeTime = wakeDate.getTime();
    return { bedtime: wakeTime - Math.round(durHours * hour), wakeTime };
  };

  const a1 = sleepAt(0, 23, 40, 7.6);
  const a2 = sleepAt(1, 0, 20, 6.8);
  const a3 = sleepAt(2, 23, 15, 8.1);
  const a4 = sleepAt(3, 1, 0, 6.4);
  const a5 = sleepAt(4, 23, 50, 7.3);

  const b1 = sleepAt(0, 0, 15, 7.2);
  const b2 = sleepAt(1, 23, 45, 7.9);
  const b3 = sleepAt(2, 0, 50, 6.5);

  return {
    roomId,
    joinedSlots: ['a', 'b'],
    distanceKm: 618,
    startedAt: new Date(now - 142 * day).toISOString().slice(0, 10),
    updatedAt: now,
    members: {
      a: {
        id: 'a',
        name: 'Софія',
        petName: 'Морі',
        petKind: 'shiba',
        status: 'free',
        statusNote: 'Заварила чай, можна писати або глянути щось',
        city: 'Київ',
        timezone: 'Europe/Kyiv',
        lastSeen: now,
        isSleeping: false,
        sleepStartedAt: null,
        lastActivityAt: now,
        online: false,
        petAffection: 78,
        petEnergy: 84,
      },
      b: {
        id: 'b',
        name: 'Максим',
        petName: 'Юна',
        petKind: 'cat',
        status: 'school',
        statusNote: 'На парах до 14:30, потім вільний',
        city: 'Варшава',
        timezone: 'Europe/Warsaw',
        lastSeen: now - 14 * 60 * 1000,
        isSleeping: false,
        sleepStartedAt: null,
        lastActivityAt: now - 14 * 60 * 1000,
        online: false,
        petAffection: 72,
        petEnergy: 68,
      },
    },
    messages: [],
    moods: [
      { id: 'seed-mood-1', memberId: 'a', mood: 'calm', note: 'Тихий ранок без поспіху', createdAt: now - 26 * hour },
      { id: 'seed-mood-2', memberId: 'b', mood: 'warm', note: 'Зрадів нашій розмові вчора', createdAt: now - 19 * hour },
      { id: 'seed-mood-3', memberId: 'a', mood: 'inspired', note: 'Склала плейліст для поїздки', createdAt: now - 12 * hour },
      { id: 'seed-mood-4', memberId: 'b', mood: 'tired', note: 'Довга дорога, хочу відпочити', createdAt: now - 6 * hour },
      { id: 'seed-mood-5', memberId: 'a', mood: 'joy', note: 'Нарешті сонце за вікном', createdAt: now - 2 * hour },
    ],
    sleepLogs: [
      { id: 'seed-sl-a1', memberId: 'a', bedtime: a1.bedtime, wakeTime: a1.wakeTime, quality: 4, source: 'auto', note: 'Визначено за активністю' },
      { id: 'seed-sl-a2', memberId: 'a', bedtime: a2.bedtime, wakeTime: a2.wakeTime, quality: 3, source: 'auto', note: 'Трохи пізно лягла' },
      { id: 'seed-sl-a3', memberId: 'a', bedtime: a3.bedtime, wakeTime: a3.wakeTime, quality: 5, source: 'quick', note: 'Чудово виспалась' },
      { id: 'seed-sl-a4', memberId: 'a', bedtime: a4.bedtime, wakeTime: a4.wakeTime, quality: 3, source: 'manual', note: 'Дочитувала книгу' },
      { id: 'seed-sl-a5', memberId: 'a', bedtime: a5.bedtime, wakeTime: a5.wakeTime, quality: 4, source: 'auto', note: 'Спокійна ніч' },
      { id: 'seed-sl-b1', memberId: 'b', bedtime: b1.bedtime, wakeTime: b1.wakeTime, quality: 4, source: 'auto', note: 'Нормальний ритм' },
      { id: 'seed-sl-b2', memberId: 'b', bedtime: b2.bedtime, wakeTime: b2.wakeTime, quality: 5, source: 'quick', note: 'Глибокий сон' },
      { id: 'seed-sl-b3', memberId: 'b', bedtime: b3.bedtime, wakeTime: b3.wakeTime, quality: 3, source: 'auto', note: 'Прокинувся від будильника' },
    ],
    media: {
      mode: 'music',
      trackId: 'rainy-loft',
      activePlaylistItemId: null,
      videoUrl: '',
      videoTitle: 'Вечірній кінозал',
      isPlaying: false,
      positionSec: 0,
      updatedAt: now,
      updatedBy: 'a',
    },
    playlist: [],
    dailySongs: [],
    schedule: [
      { id: 'seed-sch-1', ownerId: 'a', dayOfWeek: 1, startTime: '08:30', endTime: '14:00', title: 'Школа', category: 'school' },
      { id: 'seed-sch-2', ownerId: 'a', dayOfWeek: 1, startTime: '16:00', endTime: '17:30', title: 'Англійська (додаткова)', category: 'extra' },
      { id: 'seed-sch-3', ownerId: 'b', dayOfWeek: 1, startTime: '09:00', endTime: '14:30', title: 'Уроки / пари', category: 'school' },
      { id: 'seed-sch-4', ownerId: 'b', dayOfWeek: 1, startTime: '17:00', endTime: '18:30', title: 'Тренування', category: 'sport' },
    ],
    careNotes: [
      {
        id: 'seed-care-1',
        fromId: 'b',
        toId: 'a',
        text: 'Одягни шапку, сьогодні холодно!',
        emoji: '🧢',
        season: 'winter',
        createdAt: now - 3 * hour,
      },
    ],
    drawing: { dataUrl: null, updatedBy: null, updatedAt: 0 },
    wishlist: [],
    bucketList: [
      { id: 'seed-bk-1', title: 'Переглянути «Труднощі перекладу» ввечері', category: 'movie', addedBy: 'a', done: false, createdAt: now - 3 * day },
      { id: 'seed-bk-2', title: 'Зібрати спільний осінній плейліст', category: 'music', addedBy: 'b', done: false, createdAt: now - 2 * day },
      { id: 'seed-bk-3', title: 'Запланувати вихідні та купити квитки', category: 'plan', addedBy: 'a', done: false, createdAt: now - day },
      { id: 'seed-bk-4', title: 'Надсилати по одному фото дня щовечора', category: 'talk', addedBy: 'b', done: true, createdAt: now - 5 * day },
    ],
  };
}

const rooms = new Map<string, RoomState>();

function loadRooms() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')) as Record<string, RoomState>;
      for (const [key, val] of Object.entries(parsed)) {
        val.members.a.online = false;
        val.members.b.online = false;
        if (!Array.isArray(val.playlist)) val.playlist = [];
        if (!Array.isArray(val.dailySongs)) val.dailySongs = [];
        if (!Array.isArray(val.schedule)) val.schedule = [];
        if (!Array.isArray(val.careNotes)) val.careNotes = [];
        if (!val.drawing) val.drawing = { dataUrl: null, updatedBy: null, updatedAt: 0 };
        if (!Array.isArray(val.wishlist)) val.wishlist = [];
        if (Array.isArray(val.messages)) {
          val.messages = val.messages.filter(
            (m) => !String(m.id || '').startsWith('seed-msg-') && m.kind !== 'system'
          );
        } else {
          val.messages = [];
        }
        rooms.set(key, val);
      }
    }
  } catch (err) {
    console.warn('Could not load saved rooms:', err);
  }
}

let saveTimer: NodeJS.Timeout | null = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const obj: Record<string, RoomState> = {};
      for (const [k, v] of rooms.entries()) {
        obj[k] = v;
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(obj, null, 2), 'utf-8');
    } catch (err) {
      console.warn('Could not persist rooms:', err);
    }
  }, 500);
}

function getOrCreateRoom(roomId: string): RoomState {
  const id = sanitizeRoomId(roomId);
  let room = rooms.get(id);
  if (!room) {
    room = makeDefaultRoom(id);
    rooms.set(id, room);
    scheduleSave();
  }
  return room;
}

loadRooms();
getOrCreateRoom('PORUCH');

interface ClientMeta {
  ws: WebSocket;
  roomId: string;
  memberId: MemberId;
}

const roomClients = new Map<string, Set<ClientMeta>>();

function getOnlineSlots(roomId: string): MemberId[] {
  const set = roomClients.get(roomId);
  if (!set) return [];
  const slots = new Set<MemberId>();
  for (const c of set) slots.add(c.memberId);
  return Array.from(slots);
}

function broadcast(roomId: string, event: ServerEvent, exclude?: WebSocket) {
  const set = roomClients.get(roomId);
  if (!set) return;
  const payload = JSON.stringify(event);
  for (const client of set) {
    if (exclude && client.ws === exclude) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function clampStr(v: unknown, max: number): string {
  return String(v ?? '').trim().slice(0, max);
}

async function start() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  // Live weather proxy via Open-Meteo (free, no API key required) with 10-min cache
  const weatherCache = new Map<string, { at: number; data: Record<string, unknown> }>();
  app.get('/api/weather', async (req, res) => {
    const city = clampStr(req.query.city, 60);
    if (!city) {
      res.status(400).json({ error: 'City is required' });
      return;
    }
    const cacheKey = city.toLowerCase();
    const cached = weatherCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
      res.json(cached.data);
      return;
    }
    try {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=uk&format=json`;
      const geoRes = await fetch(geoUrl);
      if (!geoRes.ok) {
        res.status(502).json({ error: 'Weather geocoding unavailable' });
        return;
      }
      const geoJson = (await geoRes.json()) as {
        results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
      };
      const first = geoJson.results?.[0];
      if (!first) {
        res.status(404).json({ error: 'Місто не знайдено' });
        return;
      }
      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${first.latitude}&longitude=${first.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&wind_speed_unit=kmh&timezone=auto`;
      const fRes = await fetch(forecastUrl);
      if (!fRes.ok) {
        res.status(502).json({ error: 'Weather forecast unavailable' });
        return;
      }
      const fJson = (await fRes.json()) as {
        current?: {
          temperature_2m?: number;
          apparent_temperature?: number;
          relative_humidity_2m?: number;
          wind_speed_10m?: number;
          precipitation?: number;
          weather_code?: number;
          is_day?: number;
        };
      };
      const cur = fJson.current || {};
      const data = {
        city,
        resolvedName: first.name,
        country: first.country || '',
        tempC: Math.round(Number(cur.temperature_2m ?? 0)),
        feelsLikeC: Math.round(Number(cur.apparent_temperature ?? cur.temperature_2m ?? 0)),
        humidity: Math.round(Number(cur.relative_humidity_2m ?? 0)),
        windKmh: Math.round(Number(cur.wind_speed_10m ?? 0)),
        precipitationMm: Number(cur.precipitation ?? 0),
        weatherCode: Number(cur.weather_code ?? 0),
        isDay: cur.is_day !== 0,
        fetchedAt: Date.now(),
      };
      weatherCache.set(cacheKey, { at: Date.now(), data });
      res.json(data);
    } catch {
      res.status(502).json({ error: 'Не вдалося отримати погоду' });
    }
  });

  app.get('/api/rooms/:roomId', (req, res) => {
    const room = getOrCreateRoom(req.params.roomId);
    const onlineSlots = getOnlineSlots(room.roomId);
    room.members.a.online = onlineSlots.includes('a');
    room.members.b.online = onlineSlots.includes('b');
    res.json({ state: room, onlineSlots });
  });

  app.post('/api/rooms/create', (req, res) => {
    let code = generateInviteCode();
    let guard = 0;
    while (rooms.has(code) && guard < 20) {
      code = generateInviteCode();
      guard++;
    }
    const body = (req.body || {}) as {
      name?: string;
      city?: string;
      timezone?: string;
      birthday?: string;
      gender?: 'female' | 'male';
      petName?: string;
      petKind?: 'shiba' | 'cat';
    };
    const room = makeFreshPairRoom(code, body);
    rooms.set(code, room);
    scheduleSave();
    res.json({ roomId: code, memberId: 'a', state: room });
  });

  app.post('/api/rooms/join', (req, res) => {
    const body = (req.body || {}) as {
      code?: string;
      name?: string;
      city?: string;
      timezone?: string;
      birthday?: string;
      gender?: 'female' | 'male';
      petName?: string;
      petKind?: 'shiba' | 'cat';
    };
    const rawCode = String(body.code || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').trim();
    if (!rawCode || rawCode.length < 3) {
      res.status(400).json({ error: 'Введіть коректний код запрошення від друга.' });
      return;
    }
    // Also match code typed without dash (e.g., ABC123 -> ABC-123)
    const normalized = rawCode.length === 6 && !rawCode.includes('-')
      ? `${rawCode.slice(0, 3)}-${rawCode.slice(3)}`
      : rawCode;
    const room = rooms.get(rawCode) || rooms.get(normalized);
    if (!room) {
      res.status(404).json({ error: 'Кімнату з таким кодом не знайдено. Перевірте код у друга.' });
      return;
    }
    const now = Date.now();
    if (!Array.isArray(room.joinedSlots)) room.joinedSlots = ['a'];
    if (!room.joinedSlots.includes('b')) room.joinedSlots.push('b');

    const cleanGender = sanitizeGender(body.gender) ?? room.members.b.gender;
    room.members.b = {
      ...room.members.b,
      name: clampStr(body.name, 28) || room.members.b.name || 'Друг',
      city: clampStr(body.city, 40) || room.members.b.city || 'Варшава',
      timezone: clampStr(body.timezone, 50) || room.members.b.timezone || 'Europe/Warsaw',
      birthday: sanitizeBirthday(body.birthday) || room.members.b.birthday || '',
      gender: cleanGender,
      petName: clampStr(body.petName, 24) || room.members.b.petName || 'Юна',
      petKind: body.petKind === 'shiba' ? 'shiba' : body.petKind === 'cat' ? 'cat' : room.members.b.petKind,
      status: 'free',
      statusNote: cleanGender === 'female' ? 'Щойно приєдналась!' : cleanGender === 'male' ? 'Щойно приєднався!' : 'Щойно приєднався(-лась)!',
      lastSeen: now,
      lastActivityAt: now,
      online: true,
    };
    room.updatedAt = now;
    scheduleSave();
    broadcast(room.roomId, {
      type: 'room:paired',
      joinedSlots: room.joinedSlots,
      state: room,
    });
    res.json({ roomId: room.roomId, memberId: 'b', state: room });
  });

  app.post('/api/rooms/:code/device-activity', (req, res) => {
    const rawCode = String(req.params.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    let foundKey: string | null = null;
    for (const k of rooms.keys()) {
      if (k.replace(/-/g, '') === rawCode) {
        foundKey = k;
        break;
      }
    }
    if (!foundKey) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    const room = rooms.get(foundKey)!;
    const body = req.body || {};
    const memberId: MemberId = body.memberId === 'b' ? 'b' : 'a';
    const target = room.members[memberId];
    const now = Date.now();

    const allowedStatuses = ['free', 'school', 'busy', 'commute', 'sleep', 'talk', 'offended'] as const;
    if (typeof body.status === 'string' && (allowedStatuses as readonly string[]).includes(body.status)) {
      target.status = body.status as typeof allowedStatuses[number];
    }
    if (typeof body.statusNote === 'string') {
      target.statusNote = clampStr(body.statusNote, 120);
    } else if (typeof body.foregroundApp === 'string' && body.foregroundApp.trim()) {
      target.statusNote = clampStr(body.foregroundApp, 60);
    }
    if (typeof body.isScreenOn === 'boolean' && !body.isScreenOn && body.status === 'sleep') {
      target.isSleeping = true;
      if (!target.sleepStartedAt) target.sleepStartedAt = now;
    } else if (body.isScreenOn === true && target.isSleeping && body.status !== 'sleep') {
      target.isSleeping = false;
      target.sleepStartedAt = null;
    }
    if (typeof body.lastActivityAt === 'number' && Number.isFinite(body.lastActivityAt)) {
      target.lastActivityAt = body.lastActivityAt;
    } else {
      target.lastActivityAt = now;
    }
    target.lastSeen = now;
    room.updatedAt = now;

    if (
      body.sleepEvent &&
      typeof body.sleepEvent.bedtime === 'number' &&
      typeof body.sleepEvent.wakeTime === 'number' &&
      body.sleepEvent.wakeTime > body.sleepEvent.bedtime
    ) {
      const sleepLog = {
        id: `nat-sl-${now}`,
        memberId,
        bedtime: body.sleepEvent.bedtime,
        wakeTime: body.sleepEvent.wakeTime,
        quality: Math.max(1, Math.min(5, Math.round(Number(body.sleepEvent.quality) || 4))) as 1 | 2 | 3 | 4 | 5,
        source: 'auto' as const,
        note: clampStr(body.sleepEvent.note, 100) || 'Зчитано датчиком Android',
      };
      room.sleepLogs.unshift(sleepLog);
      if (room.sleepLogs.length > 90) room.sleepLogs = room.sleepLogs.slice(0, 90);
      broadcast(room.roomId, { type: 'sleep:added', log: sleepLog });
    }

    scheduleSave();
    broadcast(room.roomId, { type: 'member:updated', member: target });
    res.json({ ok: true, memberId, status: target.status, updatedAt: now });
  });

  app.get('/api/rooms/:code/notifications-since', (req, res) => {
    const rawCode = String(req.params.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    let foundKey: string | null = null;
    for (const k of rooms.keys()) {
      if (k.replace(/-/g, '') === rawCode) {
        foundKey = k;
        break;
      }
    }
    if (!foundKey) {
      res.status(404).json({ items: [], latestAt: Date.now() });
      return;
    }
    const room = rooms.get(foundKey)!;
    const memberId: MemberId = req.query.memberId === 'b' ? 'b' : 'a';
    const since = Number(req.query.since) || 0;
    const friendId: MemberId = memberId === 'a' ? 'b' : 'a';
    const friendName = room.members[friendId]?.name || 'Друг';

    const msgItems = room.messages
      .filter((m) => m.senderId === friendId && m.createdAt > since)
      .slice(-5)
      .map((m) => ({
        id: m.id,
        title: m.kind === 'nudge' ? `${friendName} нагадує про себе` : friendName,
        body: m.text,
        kind: m.kind,
        createdAt: m.createdAt,
      }));

    const careItems = (room.careNotes || [])
      .filter(
        (c) =>
          c.fromId === friendId &&
          c.createdAt > since &&
          !msgItems.some((m) => m.id === `care-msg-${c.id}`)
      )
      .slice(-3)
      .map((c) => ({
        id: c.id,
        title: `${c.emoji} Турбота від ${friendName}`,
        body: c.text,
        kind: 'care',
        createdAt: c.createdAt,
      }));

    const items = [...msgItems, ...careItems].sort((a, b) => a.createdAt - b.createdAt).slice(-5);
    const latestAt = items.length > 0 ? items[items.length - 1].createdAt : since || Date.now();
    res.json({ items, latestAt });
  });

  // Expose latest shared drawing PNG for Android home-screen widget
  app.get('/api/rooms/:code/drawing.png', (req, res) => {
    const rawCode = String(req.params.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    let foundKey: string | null = null;
    for (const k of rooms.keys()) {
      if (k.replace(/-/g, '') === rawCode) {
        foundKey = k;
        break;
      }
    }
    if (!foundKey) {
      res.status(404).end();
      return;
    }
    const drawing = rooms.get(foundKey)!.drawing;
    if (!drawing?.dataUrl || !drawing.dataUrl.startsWith('data:image/')) {
      res.status(204).end();
      return;
    }
    const commaIdx = drawing.dataUrl.indexOf(',');
    if (commaIdx === -1) {
      res.status(204).end();
      return;
    }
    const metaPart = drawing.dataUrl.slice(5, commaIdx);
    const mime = metaPart.split(';')[0] || 'image/png';
    const buf = Buffer.from(drawing.dataUrl.slice(commaIdx + 1), 'base64');
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'no-store');
    res.send(buf);
  });

  if (isProduction) {
    const distDir = path.join(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let meta: ClientMeta | null = null;

    ws.on('message', (raw) => {
      let ev: ClientEvent;
      try {
        ev = JSON.parse(String(raw)) as ClientEvent;
      } catch {
        return;
      }

      if (ev.type === 'room:join') {
        const roomId = sanitizeRoomId(ev.roomId);
        const memberId: MemberId = ev.memberId === 'b' ? 'b' : 'a';

        if (meta) {
          const prevSet = roomClients.get(meta.roomId);
          prevSet?.delete(meta);
        }

        meta = { ws, roomId, memberId };
        if (!roomClients.has(roomId)) roomClients.set(roomId, new Set());
        roomClients.get(roomId)!.add(meta);

        const room = getOrCreateRoom(roomId);
        if (!Array.isArray(room.joinedSlots)) room.joinedSlots = ['a', 'b'];
        const onlineSlots = getOnlineSlots(roomId);
        room.members.a.online = onlineSlots.includes('a');
        room.members.b.online = onlineSlots.includes('b');
        room.members[memberId].lastSeen = Date.now();
        scheduleSave();

        ws.send(JSON.stringify({ type: 'room:init', state: room, onlineSlots } satisfies ServerEvent));
        broadcast(roomId, {
          type: 'presence:update',
          onlineSlots,
          memberId,
          online: true,
          lastSeen: room.members[memberId].lastSeen,
        }, ws);
        return;
      }

      if (!meta) return;
      const room = getOrCreateRoom(meta.roomId);
      const now = Date.now();

      switch (ev.type) {
        case 'member:update': {
          const target = room.members[meta.memberId];
          const p = ev.patch;
          if (p.name !== undefined) target.name = clampStr(p.name, 28) || target.name;
          if (p.petName !== undefined) target.petName = clampStr(p.petName, 24) || target.petName;
          if (p.petKind === 'shiba' || p.petKind === 'cat') target.petKind = p.petKind;
          if (p.userAvatarUrl === null || (typeof p.userAvatarUrl === 'string' && p.userAvatarUrl.length < 180000)) {
            target.userAvatarUrl = p.userAvatarUrl;
          }
          if (p.petAvatarUrl === null || (typeof p.petAvatarUrl === 'string' && p.petAvatarUrl.length < 180000)) {
            target.petAvatarUrl = p.petAvatarUrl;
          }
          if (p.status && ['free', 'school', 'busy', 'commute', 'sleep', 'talk', 'offended'].includes(p.status)) {
            target.status = p.status;
          }
          if (p.statusNote !== undefined) target.statusNote = clampStr(p.statusNote, 120);
          if (p.offendedReason !== undefined) target.offendedReason = clampStr(p.offendedReason, 200);
          if (p.city !== undefined) target.city = clampStr(p.city, 40);
          if (p.timezone !== undefined) target.timezone = clampStr(p.timezone, 50) || 'Europe/Kyiv';
          if (p.birthday !== undefined) target.birthday = sanitizeBirthday(p.birthday);
          if (p.gender !== undefined) target.gender = sanitizeGender(p.gender);
          if (typeof p.isSleeping === 'boolean') target.isSleeping = p.isSleeping;
          if (p.sleepStartedAt === null || typeof p.sleepStartedAt === 'number') {
            target.sleepStartedAt = p.sleepStartedAt;
          }
          if (typeof p.lastActivityAt === 'number') target.lastActivityAt = p.lastActivityAt;
          if (p.accentHex !== undefined) target.accentHex = clampStr(p.accentHex, 24);
          if (typeof p.petAffection === 'number') target.petAffection = Math.max(0, Math.min(100, Math.round(p.petAffection)));
          if (typeof p.petEnergy === 'number') target.petEnergy = Math.max(0, Math.min(100, Math.round(p.petEnergy)));
          if (p.petReaction === null) {
            target.petReaction = null;
          } else if (p.petReaction && typeof p.petReaction.text === 'string') {
            target.petReaction = {
              key: p.petReaction.key,
              emoji: clampStr(p.petReaction.emoji, 8) || '🤍',
              text: clampStr(p.petReaction.text, 80),
              fromId: meta.memberId,
              at: now,
            };
          }
          target.lastSeen = now;
          target.online = true;
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'member:updated', member: target });
          break;
        }
        case 'pet:interact': {
          const targetId: MemberId = ev.targetId === 'b' ? 'b' : 'a';
          if (targetId === meta.memberId) return;
          const target = room.members[targetId];
          if (ev.action === 'pet') {
            target.petAffection = Math.min(100, (target.petAffection ?? 70) + 6);
            target.petReaction = {
              key: 'pet',
              emoji: '🤍',
              text: target.petKind === 'cat' ? 'Тихенько мурчить від погладжувань' : 'Радісно махає хвостиком',
              fromId: meta.memberId,
              at: now,
            };
          } else if (ev.action === 'treat') {
            target.petEnergy = Math.min(100, (target.petEnergy ?? 70) + 8);
            target.petAffection = Math.min(100, (target.petAffection ?? 70) + 4);
            target.petReaction = {
              key: 'treat',
              emoji: '🍵',
              text: 'Смакує гостинець і дякує лапкою',
              fromId: meta.memberId,
              at: now,
            };
          }
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'member:updated', member: target });
          break;
        }
        case 'activity:ping': {
          const target = room.members[meta.memberId];
          target.lastActivityAt = typeof ev.at === 'number' ? ev.at : now;
          target.lastSeen = now;
          scheduleSave();
          break;
        }
        case 'chat:send': {
          const msg = ev.message;
          if (!msg?.id || room.messages.some((m) => m.id === msg.id)) return;
          const cleanText = clampStr(msg.text, 1000);
          if (!cleanText) return;
          const cleanMsg = {
            id: clampStr(msg.id, 64),
            senderId: meta.memberId,
            text: cleanText,
            kind: msg.kind === 'nudge' ? 'nudge' : 'text',
            nudgeKey: msg.nudgeKey,
            replyToId: msg.replyToId ? clampStr(msg.replyToId, 64) : undefined,
            reactions: {},
            createdAt: typeof msg.createdAt === 'number' ? msg.createdAt : now,
          } as const;
          room.messages.push(cleanMsg);
          if (room.messages.length > 250) room.messages = room.messages.slice(-250);

          // Automatically trigger the friend's virtual pet reaction when a nudge arrives
          if (cleanMsg.kind === 'nudge' && cleanMsg.nudgeKey) {
            const friendId: MemberId = meta.memberId === 'a' ? 'b' : 'a';
            const friendMember = room.members[friendId];
            const reactionMap: Record<string, { emoji: string; text: string }> = {
              miss: { emoji: '🫶', text: 'Притулилась ближче й чекає на тебе' },
              attention: { emoji: '👀', text: 'Тихо тягнеться лапкою по увагу' },
              hug: { emoji: '🤍', text: 'Обіймає мʼякенько й гріється поруч' },
              thinking: { emoji: '☁️', text: 'Замислено дивиться у вікно' },
              photo: { emoji: '📸', text: 'Цікаво виглядає — хоче фото' },
              call: { emoji: '🎧', text: 'Вдягла навушники й чекає на дзвінок' },
            };
            const rx = reactionMap[cleanMsg.nudgeKey];
            if (rx) {
              friendMember.petReaction = {
                key: cleanMsg.nudgeKey,
                emoji: rx.emoji,
                text: rx.text,
                fromId: meta.memberId,
                at: now,
              };
              friendMember.petAffection = Math.min(100, (friendMember.petAffection ?? 70) + 3);
              broadcast(meta.roomId, { type: 'member:updated', member: friendMember });
            }
          }

          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'chat:message', message: cleanMsg });
          break;
        }
        case 'chat:sync_batch': {
          if (!Array.isArray(ev.messages)) return;
          for (const msg of ev.messages.slice(0, 50)) {
            if (!msg?.id || room.messages.some((m) => m.id === msg.id)) continue;
            const cleanText = clampStr(msg.text, 1000);
            if (!cleanText) continue;
            const cleanMsg = {
              id: clampStr(msg.id, 64),
              senderId: meta.memberId,
              text: cleanText,
              kind: msg.kind === 'nudge' ? 'nudge' : 'text',
              nudgeKey: msg.nudgeKey,
              replyToId: msg.replyToId ? clampStr(msg.replyToId, 64) : undefined,
              reactions: {},
              createdAt: typeof msg.createdAt === 'number' ? msg.createdAt : now,
            } as const;
            room.messages.push(cleanMsg);
            broadcast(meta.roomId, { type: 'chat:message', message: cleanMsg });
          }
          room.messages.sort((x, y) => x.createdAt - y.createdAt);
          if (room.messages.length > 250) room.messages = room.messages.slice(-250);
          room.updatedAt = now;
          scheduleSave();
          break;
        }
        case 'chat:react': {
          const msg = room.messages.find((m) => m.id === ev.messageId);
          if (!msg) return;
          const emoji = clampStr(ev.emoji, 8);
          if (!emoji) return;
          if (!msg.reactions) msg.reactions = {};
          const list = new Set<MemberId>(msg.reactions[emoji] || []);
          if (list.has(meta.memberId)) list.delete(meta.memberId);
          else list.add(meta.memberId);
          if (list.size === 0) delete msg.reactions[emoji];
          else msg.reactions[emoji] = Array.from(list);
          scheduleSave();
          broadcast(meta.roomId, { type: 'chat:reacted', messageId: msg.id, reactions: msg.reactions });
          break;
        }
        case 'mood:add': {
          const entry = ev.entry;
          if (!entry?.id || room.moods.some((m) => m.id === entry.id)) return;
          const validMoods = ['calm', 'joy', 'warm', 'tired', 'anxious', 'sad', 'inspired'];
          if (!validMoods.includes(entry.mood)) return;
          const cleanEntry = {
            id: clampStr(entry.id, 64),
            memberId: meta.memberId,
            mood: entry.mood,
            note: clampStr(entry.note, 140),
            createdAt: typeof entry.createdAt === 'number' ? entry.createdAt : now,
          };
          room.moods.push(cleanEntry);
          if (room.moods.length > 120) room.moods = room.moods.slice(-120);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'mood:added', entry: cleanEntry });
          break;
        }
        case 'mood:delete': {
          const idx = room.moods.findIndex((m) => m.id === ev.id);
          if (idx === -1) return;
          room.moods.splice(idx, 1);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'mood:deleted', id: ev.id });
          break;
        }
        case 'sleep:add': {
          const log = ev.log;
          if (!log?.id || room.sleepLogs.some((s) => s.id === log.id)) return;
          if (typeof log.bedtime !== 'number' || typeof log.wakeTime !== 'number' || log.wakeTime <= log.bedtime) return;
          const cleanLog = {
            id: clampStr(log.id, 64),
            memberId: meta.memberId,
            bedtime: log.bedtime,
            wakeTime: log.wakeTime,
            quality: ([1, 2, 3, 4, 5].includes(log.quality) ? log.quality : 4) as 1 | 2 | 3 | 4 | 5,
            source: (['auto', 'manual', 'quick'].includes(log.source) ? log.source : 'manual') as 'auto' | 'manual' | 'quick',
            note: clampStr(log.note, 140),
          };
          room.sleepLogs.unshift(cleanLog);
          room.sleepLogs.sort((x, y) => y.wakeTime - x.wakeTime);
          if (room.sleepLogs.length > 60) room.sleepLogs = room.sleepLogs.slice(0, 60);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'sleep:added', log: cleanLog });
          break;
        }
        case 'sleep:delete': {
          const idx = room.sleepLogs.findIndex((s) => s.id === ev.id);
          if (idx === -1) return;
          room.sleepLogs.splice(idx, 1);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'sleep:deleted', id: ev.id });
          break;
        }
        case 'media:update': {
          const p = ev.patch;
          if (p.mode === 'music' || p.mode === 'video') room.media.mode = p.mode;
          if (p.trackId !== undefined) room.media.trackId = clampStr(p.trackId, 48);
          if (p.activePlaylistItemId === null || p.activePlaylistItemId !== undefined) {
            room.media.activePlaylistItemId = p.activePlaylistItemId ? clampStr(p.activePlaylistItemId, 64) : null;
          }
          if (p.videoUrl !== undefined) room.media.videoUrl = clampStr(p.videoUrl, 500);
          if (p.videoTitle !== undefined) room.media.videoTitle = clampStr(p.videoTitle, 100);
          if (typeof p.isPlaying === 'boolean') room.media.isPlaying = p.isPlaying;
          if (typeof p.positionSec === 'number' && Number.isFinite(p.positionSec)) {
            room.media.positionSec = Math.max(0, p.positionSec);
          }
          room.media.updatedAt = now;
          room.media.updatedBy = meta.memberId;
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'media:updated', media: room.media });
          break;
        }
        case 'playlist:add': {
          if (!Array.isArray(room.playlist)) room.playlist = [];
          const tr = ev.track;
          if (!tr?.id || room.playlist.some((x) => x.id === tr.id)) return;
          const cleanUrl = clampStr(tr.url, 500);
          if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) return;
          const cleanTrack = {
            id: clampStr(tr.id, 64),
            title: clampStr(tr.title, 100) || 'Трек',
            artist: clampStr(tr.artist, 80) || 'Плейлист',
            source: (['spotify', 'telegram', 'audio', 'ambient'].includes(tr.source) ? tr.source : 'audio') as 'spotify' | 'telegram' | 'audio' | 'ambient',
            url: cleanUrl,
            addedBy: meta.memberId,
            createdAt: typeof tr.createdAt === 'number' ? tr.createdAt : now,
          };
          room.playlist.unshift(cleanTrack);
          if (room.playlist.length > 60) room.playlist = room.playlist.slice(0, 60);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'playlist:added', track: cleanTrack });
          break;
        }
        case 'playlist:delete': {
          if (!Array.isArray(room.playlist)) return;
          const idx = room.playlist.findIndex((x) => x.id === ev.id);
          if (idx === -1) return;
          room.playlist.splice(idx, 1);
          if (room.media.activePlaylistItemId === ev.id) room.media.activePlaylistItemId = null;
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'playlist:deleted', id: ev.id });
          break;
        }
        case 'song:set': {
          if (!Array.isArray(room.dailySongs)) room.dailySongs = [];
          const s = ev.entry;
          if (!s?.id) return;
          const date = /^\d{4}-\d{2}-\d{2}$/.test(String(s.date || '')) ? s.date : new Date(now).toISOString().slice(0, 10);
          const title = clampStr(s.title, 120);
          if (!title) return;
          const rawUrl = clampStr(s.url, 500);
          const safeUrl = rawUrl && /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
          const source = (['telegram', 'spotify', 'youtube', 'audio'].includes(s.source) ? s.source : 'telegram') as 'telegram' | 'spotify' | 'youtube' | 'audio';
          const senderId = meta.memberId;
          const cleanSong = {
            id: clampStr(s.id, 64),
            memberId: senderId,
            date,
            title,
            artist: clampStr(s.artist, 80),
            url: safeUrl,
            source,
            note: clampStr(s.note, 180),
            createdAt: now,
          };
          room.dailySongs = room.dailySongs.filter((x) => !(x.memberId === senderId && x.date === date));
          room.dailySongs.unshift(cleanSong);
          if (room.dailySongs.length > 60) room.dailySongs = room.dailySongs.slice(0, 60);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'song:updated', entry: cleanSong });
          break;
        }
        case 'song:delete': {
          if (!Array.isArray(room.dailySongs)) return;
          const idx = room.dailySongs.findIndex((x) => x.id === ev.id);
          if (idx === -1) return;
          if (room.dailySongs[idx].memberId !== meta.memberId) return;
          room.dailySongs.splice(idx, 1);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'song:deleted', id: ev.id });
          break;
        }
        case 'schedule:add': {
          if (!Array.isArray(room.schedule)) room.schedule = [];
          const sc = ev.entry;
          if (!sc?.id || room.schedule.some((x) => x.id === sc.id)) return;
          const title = clampStr(sc.title, 100);
          if (!title) return;
          const dayOfWeek = Math.max(1, Math.min(7, Math.round(Number(sc.dayOfWeek) || 1)));
          const startTime = /^\d{2}:\d{2}$/.test(String(sc.startTime || '')) ? sc.startTime : '08:00';
          const endTime = sc.endTime && /^\d{2}:\d{2}$/.test(String(sc.endTime)) ? sc.endTime : undefined;
          const category = (['school', 'extra', 'study', 'sport', 'other'].includes(sc.category) ? sc.category : 'school') as 'school' | 'extra' | 'study' | 'sport' | 'other';
          const cleanEntry = {
            id: clampStr(sc.id, 64),
            ownerId: meta.memberId,
            dayOfWeek,
            startTime,
            endTime,
            title,
            category,
            note: clampStr(sc.note, 140),
          };
          room.schedule.push(cleanEntry);
          if (room.schedule.length > 140) room.schedule = room.schedule.slice(-140);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'schedule:added', entry: cleanEntry });
          break;
        }
        case 'schedule:delete': {
          if (!Array.isArray(room.schedule)) return;
          const idx = room.schedule.findIndex((x) => x.id === ev.id);
          if (idx === -1) return;
          if (room.schedule[idx].ownerId !== meta.memberId) return;
          room.schedule.splice(idx, 1);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'schedule:deleted', id: ev.id });
          break;
        }
        case 'care:send': {
          if (!Array.isArray(room.careNotes)) room.careNotes = [];
          const cn = ev.note;
          if (!cn?.id || room.careNotes.some((x) => x.id === cn.id)) return;
          const text = clampStr(cn.text, 180);
          if (!text) return;
          const friendId: MemberId = meta.memberId === 'a' ? 'b' : 'a';
          const cleanNote = {
            id: clampStr(cn.id, 64),
            fromId: meta.memberId,
            toId: friendId,
            text,
            emoji: clampStr(cn.emoji, 8) || '🤍',
            season: cn.season,
            createdAt: now,
          };
          room.careNotes.unshift(cleanNote);
          if (room.careNotes.length > 40) room.careNotes = room.careNotes.slice(0, 40);

          // Also push into chat messages so care advice appears in chat & notifications simultaneously
          const careMsgId = `care-msg-${cleanNote.id}`;
          let careChatMsg = null;
          if (!room.messages.some((m) => m.id === careMsgId)) {
            careChatMsg = {
              id: careMsgId,
              senderId: meta.memberId,
              text: `${cleanNote.emoji} Турбота: ${cleanNote.text}`,
              kind: 'nudge' as const,
              nudgeKey: 'hug' as const,
              reactions: {},
              createdAt: now,
            };
            room.messages.push(careChatMsg);
            if (room.messages.length > 250) room.messages = room.messages.slice(-250);
          }

          const friendMember = room.members[friendId];
          friendMember.petReaction = {
            key: 'hug',
            emoji: cleanNote.emoji,
            text: cleanNote.text.slice(0, 80),
            fromId: meta.memberId,
            at: now,
          };
          friendMember.petAffection = Math.min(100, (friendMember.petAffection ?? 70) + 4);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'care:sent', note: cleanNote });
          if (careChatMsg) {
            broadcast(meta.roomId, { type: 'chat:message', message: careChatMsg });
          }
          broadcast(meta.roomId, { type: 'member:updated', member: friendMember });
          break;
        }
        case 'drawing:update': {
          const rawUrl = ev.dataUrl;
          if (rawUrl !== null && (typeof rawUrl !== 'string' || !rawUrl.startsWith('data:image/') || rawUrl.length > 450000)) {
            return;
          }
          room.drawing = {
            dataUrl: rawUrl,
            updatedBy: meta.memberId,
            updatedAt: now,
          };
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'drawing:updated', drawing: room.drawing });
          break;
        }
        case 'media:burst': {
          broadcast(meta.roomId, {
            type: 'media:burst',
            emoji: clampStr(ev.emoji, 8) || '🤍',
            senderId: meta.memberId,
            burstId: clampStr(ev.burstId, 48) || String(now),
          });
          break;
        }
        case 'bucket:add': {
          const item = ev.item;
          if (!item?.id || room.bucketList.some((b) => b.id === item.id)) return;
          const title = clampStr(item.title, 120);
          if (!title) return;
          const cleanItem = {
            id: clampStr(item.id, 64),
            title,
            category: (['movie', 'music', 'plan', 'talk'].includes(item.category) ? item.category : 'plan') as 'movie' | 'music' | 'plan' | 'talk',
            addedBy: meta.memberId,
            done: Boolean(item.done),
            createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
          };
          room.bucketList.unshift(cleanItem);
          if (room.bucketList.length > 80) room.bucketList = room.bucketList.slice(0, 80);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'bucket:added', item: cleanItem });
          break;
        }
        case 'bucket:toggle': {
          const item = room.bucketList.find((b) => b.id === ev.id);
          if (!item) return;
          item.done = !item.done;
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'bucket:toggled', id: item.id, done: item.done });
          break;
        }
        case 'bucket:delete': {
          const idx = room.bucketList.findIndex((b) => b.id === ev.id);
          if (idx === -1) return;
          room.bucketList.splice(idx, 1);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'bucket:deleted', id: ev.id });
          break;
        }
        case 'wishlist:add': {
          if (!Array.isArray(room.wishlist)) room.wishlist = [];
          const w = ev.item;
          if (!w?.id || room.wishlist.some((x) => x.id === w.id)) return;
          const title = clampStr(w.title, 120);
          if (!title) return;
          const rawLink = clampStr(w.link, 400);
          const safeLink = rawLink && /^https?:\/\//i.test(rawLink) ? rawLink : '';
          const cleanWish = {
            id: clampStr(w.id, 64),
            ownerId: meta.memberId,
            title,
            note: clampStr(w.note, 200),
            link: safeLink,
            reservedBy: null as MemberId | null,
            createdAt: typeof w.createdAt === 'number' ? w.createdAt : now,
          };
          room.wishlist.unshift(cleanWish);
          if (room.wishlist.length > 80) room.wishlist = room.wishlist.slice(0, 80);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'wishlist:added', item: cleanWish });
          break;
        }
        case 'wishlist:toggle_reserve': {
          if (!Array.isArray(room.wishlist)) return;
          const item = room.wishlist.find((x) => x.id === ev.id);
          if (!item) return;
          // Only the friend (non-owner) picks/reserves the gift
          if (item.ownerId === meta.memberId) return;
          item.reservedBy = item.reservedBy === meta.memberId ? null : meta.memberId;
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'wishlist:updated', item });
          break;
        }
        case 'wishlist:delete': {
          if (!Array.isArray(room.wishlist)) return;
          const idx = room.wishlist.findIndex((x) => x.id === ev.id);
          if (idx === -1) return;
          if (room.wishlist[idx].ownerId !== meta.memberId) return;
          room.wishlist.splice(idx, 1);
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, { type: 'wishlist:deleted', id: ev.id });
          break;
        }
        case 'room:meta': {
          if (typeof ev.distanceKm === 'number' && Number.isFinite(ev.distanceKm)) {
            room.distanceKm = Math.max(0, Math.min(25000, Math.round(ev.distanceKm)));
          }
          if (typeof ev.startedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ev.startedAt)) {
            room.startedAt = ev.startedAt;
          }
          room.updatedAt = now;
          scheduleSave();
          broadcast(meta.roomId, {
            type: 'room:meta_updated',
            distanceKm: room.distanceKm,
            startedAt: room.startedAt,
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      if (!meta) return;
      const set = roomClients.get(meta.roomId);
      set?.delete(meta);
      const room = getOrCreateRoom(meta.roomId);
      const onlineSlots = getOnlineSlots(meta.roomId);
      const stillOnline = onlineSlots.includes(meta.memberId);
      room.members[meta.memberId].online = stillOnline;
      if (!stillOnline) {
        room.members[meta.memberId].lastSeen = Date.now();
        scheduleSave();
      }
      broadcast(meta.roomId, {
        type: 'presence:update',
        onlineSlots,
        memberId: meta.memberId,
        online: stillOnline,
        lastSeen: room.members[meta.memberId].lastSeen,
      });
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Poruch server listening on http://localhost:${PORT} (${isProduction ? 'prod' : 'dev'})`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
