import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BucketCategory,
  CareNote,
  CareSeason,
  ChatMessage,
  ClientEvent,
  DailySongEntry,
  MediaState,
  MemberId,
  MemberProfile,
  MoodKey,
  NudgeKey,
  PetActionKey,
  PlaylistSource,
  PlaylistTrack,
  RoomState,
  ScheduleCategory,
  ScheduleEntry,
  ServerEvent,
  SleepLog,
  WishlistItem,
} from '../types';

const QUEUE_KEY_PREFIX = 'poruch_offline_queue_';
const CACHE_KEY_PREFIX = 'poruch_room_cache_';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function readCachedRoom(roomId: string): RoomState | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY_PREFIX + roomId);
    return raw ? (JSON.parse(raw) as RoomState) : null;
  } catch {
    return null;
  }
}

function writeCachedRoom(room: RoomState) {
  try {
    localStorage.setItem(CACHE_KEY_PREFIX + room.roomId, JSON.stringify(room));
  } catch {
    // ignore quota errors
  }
}

function readQueue(roomId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY_PREFIX + roomId);
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(roomId: string, queue: ChatMessage[]) {
  try {
    localStorage.setItem(QUEUE_KEY_PREFIX + roomId, JSON.stringify(queue));
  } catch {
    // ignore quota errors
  }
}

export interface MediaBurstEvent {
  burstId: string;
  emoji: string;
  senderId: MemberId;
}

export function useRoomSync(roomId: string, memberId: MemberId) {
  const [room, setRoom] = useState<RoomState | null>(() => readCachedRoom(roomId));
  const [connected, setConnected] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [offlineModeSimulated, setOfflineModeSimulated] = useState(false);
  const [pendingCount, setPendingCount] = useState(() => readQueue(roomId).length);
  const [lastBurst, setLastBurst] = useState<MediaBurstEvent | null>(null);
  const [lastNudge, setLastNudge] = useState<{ id: string; senderId: MemberId; key: NudgeKey; text: string } | null>(null);
  const [lastIncomingMessage, setLastIncomingMessage] = useState<ChatMessage | null>(null);
  const [lastCareNote, setLastCareNote] = useState<CareNote | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<number | null>(null);
  const effectiveOnline = isOnline && !offlineModeSimulated;
  const effectiveOnlineRef = useRef(effectiveOnline);
  effectiveOnlineRef.current = effectiveOnline;

  const mergePending = useCallback((state: RoomState, rId: string): RoomState => {
    const queue = readQueue(rId);
    if (queue.length === 0) return state;
    const existingIds = new Set(state.messages.map((m) => m.id));
    const extras = queue.filter((q) => !existingIds.has(q.id)).map((q) => ({ ...q, pending: true }));
    if (extras.length === 0) return state;
    return {
      ...state,
      messages: [...state.messages, ...extras].sort((a, b) => a.createdAt - b.createdAt),
    };
  }, []);

  const sendEvent = useCallback((event: ClientEvent): boolean => {
    if (!effectiveOnlineRef.current) return false;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
      return true;
    }
    return false;
  }, []);

  const flushQueue = useCallback((rId: string) => {
    if (!effectiveOnlineRef.current) return;
    const queue = readQueue(rId);
    if (queue.length === 0) return;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'chat:sync_batch',
        messages: queue.map(({ pending: _p, ...rest }) => rest),
      } satisfies ClientEvent));
      writeQueue(rId, []);
      setPendingCount(0);
    }
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Load room cache on switch
  useEffect(() => {
    const cached = readCachedRoom(roomId);
    if (cached) setRoom(mergePending(cached, roomId));
    else setRoom(null);
    setPendingCount(readQueue(roomId).length);
  }, [roomId, mergePending]);

  // WebSocket lifecycle
  useEffect(() => {
    if (!effectiveOnline) {
      setConnected(false);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const connect = () => {
      if (cancelled || !effectiveOnlineRef.current) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        setConnected(true);
        ws.send(JSON.stringify({ type: 'room:join', roomId, memberId } satisfies ClientEvent));
        window.setTimeout(() => flushQueue(roomId), 200);
      };

      ws.onmessage = (ev) => {
        let data: ServerEvent;
        try {
          data = JSON.parse(String(ev.data)) as ServerEvent;
        } catch {
          return;
        }

        if (data.type === 'room:init') {
          const merged = mergePending(data.state, roomId);
          setRoom(merged);
          writeCachedRoom(data.state);
          return;
        }

        if (data.type === 'room:paired') {
          const nextState: RoomState = { ...data.state, joinedSlots: data.joinedSlots };
          const merged = mergePending(nextState, roomId);
          setRoom(merged);
          writeCachedRoom(nextState);
          return;
        }

        if (data.type === 'media:burst') {
          setLastBurst({ burstId: data.burstId, emoji: data.emoji, senderId: data.senderId });
          return;
        }

        setRoom((prev) => {
          if (!prev) return prev;
          let next: RoomState = prev;
          switch (data.type) {
            case 'presence:update':
              next = {
                ...prev,
                members: {
                  a: {
                    ...prev.members.a,
                    online: data.onlineSlots.includes('a'),
                    lastSeen: data.memberId === 'a' ? data.lastSeen : prev.members.a.lastSeen,
                  },
                  b: {
                    ...prev.members.b,
                    online: data.onlineSlots.includes('b'),
                    lastSeen: data.memberId === 'b' ? data.lastSeen : prev.members.b.lastSeen,
                  },
                },
              };
              break;
            case 'member:updated':
              next = {
                ...prev,
                members: { ...prev.members, [data.member.id]: data.member },
              };
              break;
            case 'chat:message': {
              const existsIdx = prev.messages.findIndex((m) => m.id === data.message.id);
              const messages = existsIdx >= 0
                ? prev.messages.map((m, i) => (i === existsIdx ? { ...data.message, pending: false } : m))
                : [...prev.messages, { ...data.message, pending: false }];
              messages.sort((a, b) => a.createdAt - b.createdAt);
              next = { ...prev, messages };
              if (data.message.senderId !== memberId) {
                setLastIncomingMessage(data.message);
              }
              if (data.message.kind === 'nudge' && data.message.nudgeKey) {
                setLastNudge({
                  id: data.message.id,
                  senderId: data.message.senderId,
                  key: data.message.nudgeKey,
                  text: data.message.text,
                });
              }
              break;
            }
            case 'chat:reacted':
              next = {
                ...prev,
                messages: prev.messages.map((m) =>
                  m.id === data.messageId ? { ...m, reactions: data.reactions } : m
                ),
              };
              break;
            case 'mood:added':
              if (prev.moods.some((m) => m.id === data.entry.id)) return prev;
              next = { ...prev, moods: [...prev.moods, data.entry] };
              break;
            case 'mood:deleted':
              next = { ...prev, moods: prev.moods.filter((m) => m.id !== data.id) };
              break;
            case 'sleep:added':
              if (prev.sleepLogs.some((s) => s.id === data.log.id)) return prev;
              next = {
                ...prev,
                sleepLogs: [data.log, ...prev.sleepLogs].sort((x, y) => y.wakeTime - x.wakeTime),
              };
              break;
            case 'sleep:deleted':
              next = { ...prev, sleepLogs: prev.sleepLogs.filter((s) => s.id !== data.id) };
              break;
            case 'media:updated':
              next = { ...prev, media: data.media };
              break;
            case 'playlist:added': {
              const list = Array.isArray(prev.playlist) ? prev.playlist : [];
              if (list.some((x) => x.id === data.track.id)) return prev;
              next = { ...prev, playlist: [data.track, ...list] };
              break;
            }
            case 'playlist:deleted':
              next = {
                ...prev,
                playlist: (prev.playlist || []).filter((x) => x.id !== data.id),
                media:
                  prev.media.activePlaylistItemId === data.id
                    ? { ...prev.media, activePlaylistItemId: null }
                    : prev.media,
              };
              break;
            case 'song:updated': {
              const list = Array.isArray(prev.dailySongs) ? prev.dailySongs : [];
              const filtered = list.filter(
                (s) => !(s.memberId === data.entry.memberId && s.date === data.entry.date) && s.id !== data.entry.id
              );
              next = { ...prev, dailySongs: [data.entry, ...filtered] };
              break;
            }
            case 'song:deleted':
              next = {
                ...prev,
                dailySongs: (prev.dailySongs || []).filter((s) => s.id !== data.id),
              };
              break;
            case 'schedule:added': {
              const list = Array.isArray(prev.schedule) ? prev.schedule : [];
              if (list.some((s) => s.id === data.entry.id)) return prev;
              next = { ...prev, schedule: [...list, data.entry] };
              break;
            }
            case 'schedule:deleted':
              next = {
                ...prev,
                schedule: (prev.schedule || []).filter((s) => s.id !== data.id),
              };
              break;
            case 'care:sent': {
              const list = Array.isArray(prev.careNotes) ? prev.careNotes : [];
              if (list.some((c) => c.id === data.note.id)) return prev;
              next = { ...prev, careNotes: [data.note, ...list].slice(0, 40) };
              if (data.note.fromId !== memberId) {
                setLastCareNote(data.note);
              }
              break;
            }
            case 'drawing:updated':
              next = { ...prev, drawing: data.drawing };
              break;
            case 'bucket:added':
              if (prev.bucketList.some((b) => b.id === data.item.id)) return prev;
              next = { ...prev, bucketList: [data.item, ...prev.bucketList] };
              break;
            case 'bucket:toggled':
              next = {
                ...prev,
                bucketList: prev.bucketList.map((b) =>
                  b.id === data.id ? { ...b, done: data.done } : b
                ),
              };
              break;
            case 'bucket:deleted':
              next = { ...prev, bucketList: prev.bucketList.filter((b) => b.id !== data.id) };
              break;
            case 'wishlist:added': {
              const list = Array.isArray(prev.wishlist) ? prev.wishlist : [];
              if (list.some((w) => w.id === data.item.id)) return prev;
              next = { ...prev, wishlist: [data.item, ...list] };
              break;
            }
            case 'wishlist:updated': {
              const list = Array.isArray(prev.wishlist) ? prev.wishlist : [];
              next = {
                ...prev,
                wishlist: list.map((w) => (w.id === data.item.id ? data.item : w)),
              };
              break;
            }
            case 'wishlist:deleted':
              next = {
                ...prev,
                wishlist: (prev.wishlist || []).filter((w) => w.id !== data.id),
              };
              break;
            case 'room:meta_updated':
              next = { ...prev, distanceKm: data.distanceKm, startedAt: data.startedAt };
              break;
          }
          writeCachedRoom(next);
          return next;
        });
      };

      ws.onclose = () => {
        setConnected(false);
        if (!cancelled && effectiveOnlineRef.current) {
          reconnectTimer.current = window.setTimeout(connect, 1800);
        }
      };

      ws.onerror = () => {
        setConnected(false);
      };
    };

    // Initial HTTP hydration for fast paint before WS open
    fetch(`/api/rooms/${encodeURIComponent(roomId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { state?: RoomState } | null) => {
        if (!cancelled && json?.state) {
          setRoom((prev) => prev || mergePending(json.state!, roomId));
          writeCachedRoom(json.state);
        }
      })
      .catch(() => {});

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer.current !== null) window.clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [roomId, memberId, effectiveOnline, flushQueue, mergePending]);

  const updateMember = useCallback(
    (patch: Partial<Omit<MemberProfile, 'id' | 'online'>>) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next: RoomState = {
          ...prev,
          members: {
            ...prev.members,
            [memberId]: { ...prev.members[memberId], ...patch, lastSeen: Date.now() },
          },
        };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'member:update', patch });
    },
    [memberId, sendEvent]
  );

  const interactPet = useCallback(
    (targetId: MemberId, action: PetActionKey) => {
      if (targetId === memberId) return;
      const now = Date.now();
      setRoom((prev) => {
        if (!prev) return prev;
        const target = prev.members[targetId];
        const nextAff = Math.min(100, (target.petAffection ?? 70) + (action === 'pet' ? 6 : 4));
        const nextEn = action === 'treat' ? Math.min(100, (target.petEnergy ?? 70) + 8) : target.petEnergy ?? 70;
        const nextReaction = {
          key: action,
          emoji: action === 'pet' ? '🤍' : '🍵',
          text:
            action === 'pet'
              ? target.petKind === 'cat'
                ? 'Тихенько мурчить від погладжувань'
                : 'Радісно махає хвостиком'
              : 'Смакує гостинець і дякує лапкою',
          fromId: memberId,
          at: now,
        };
        const next: RoomState = {
          ...prev,
          members: {
            ...prev.members,
            [targetId]: { ...target, petAffection: nextAff, petEnergy: nextEn, petReaction: nextReaction },
          },
        };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'pet:interact', targetId, action });
    },
    [memberId, sendEvent]
  );

  const sendMessage = useCallback(
    (text: string, opts?: { kind?: 'text' | 'nudge'; nudgeKey?: NudgeKey; replyToId?: string }) => {
      const clean = text.trim();
      if (!clean) return;
      const msg: ChatMessage = {
        id: makeId('msg'),
        senderId: memberId,
        text: clean,
        kind: opts?.kind || 'text',
        nudgeKey: opts?.nudgeKey,
        replyToId: opts?.replyToId,
        reactions: {},
        createdAt: Date.now(),
      };

      const sent = sendEvent({ type: 'chat:send', message: msg });
      if (!sent) {
        // Queue locally so offline chat genuinely works and syncs when online
        const queue = readQueue(roomId);
        const queuedMsg: ChatMessage = { ...msg, pending: true };
        writeQueue(roomId, [...queue, queuedMsg]);
        setPendingCount(queue.length + 1);
        setRoom((prev) => {
          if (!prev) return prev;
          const next = { ...prev, messages: [...prev.messages, queuedMsg] };
          writeCachedRoom(next);
          return next;
        });
      } else {
        setRoom((prev) => {
          if (!prev || prev.messages.some((m) => m.id === msg.id)) return prev;
          const next = { ...prev, messages: [...prev.messages, msg] };
          writeCachedRoom(next);
          return next;
        });
      }

      if (msg.kind === 'nudge' && msg.nudgeKey) {
        setLastNudge({ id: msg.id, senderId: memberId, key: msg.nudgeKey, text: msg.text });
        const friendId: MemberId = memberId === 'a' ? 'b' : 'a';
        const rxMap: Record<NudgeKey, { emoji: string; text: string }> = {
          miss: { emoji: '🫶', text: 'Притулилась ближче й чекає на тебе' },
          attention: { emoji: '👀', text: 'Тихо тягнеться лапкою по увагу' },
          hug: { emoji: '🤍', text: 'Обіймає мʼякенько й гріється поруч' },
          thinking: { emoji: '☁️', text: 'Замислено дивиться у вікно' },
          photo: { emoji: '📸', text: 'Цікаво виглядає — хоче фото' },
          call: { emoji: '🎧', text: 'Вдягла навушники й чекає на дзвінок' },
        };
        const rx = rxMap[msg.nudgeKey];
        setRoom((prev) => {
          if (!prev) return prev;
          const friend = prev.members[friendId];
          return {
            ...prev,
            members: {
              ...prev.members,
              [friendId]: {
                ...friend,
                petAffection: Math.min(100, (friend.petAffection ?? 70) + 3),
                petReaction: { key: msg.nudgeKey!, emoji: rx.emoji, text: rx.text, fromId: memberId, at: Date.now() },
              },
            },
          };
        });
      }
    },
    [memberId, roomId, sendEvent]
  );

  const reactMessage = useCallback(
    (messageId: string, emoji: string) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          messages: prev.messages.map((m) => {
            if (m.id !== messageId) return m;
            const set = new Set<MemberId>(m.reactions?.[emoji] || []);
            if (set.has(memberId)) set.delete(memberId);
            else set.add(memberId);
            const reactions = { ...(m.reactions || {}) };
            if (set.size === 0) delete reactions[emoji];
            else reactions[emoji] = Array.from(set);
            return { ...m, reactions };
          }),
        };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'chat:react', messageId, emoji, memberId });
    },
    [memberId, sendEvent]
  );

  const addMood = useCallback(
    (mood: MoodKey, note: string) => {
      const entry = {
        id: makeId('mood'),
        memberId,
        mood,
        note: note.trim(),
        createdAt: Date.now(),
      };
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, moods: [...prev.moods, entry] };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'mood:add', entry });
    },
    [memberId, sendEvent]
  );

  const deleteMood = useCallback(
    (id: string) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, moods: prev.moods.filter((m) => m.id !== id) };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'mood:delete', id });
    },
    [sendEvent]
  );

  const addSleepLog = useCallback(
    (log: Omit<SleepLog, 'id' | 'memberId'>) => {
      const full: SleepLog = { ...log, id: makeId('sl'), memberId };
      setRoom((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          sleepLogs: [full, ...prev.sleepLogs].sort((a, b) => b.wakeTime - a.wakeTime),
        };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'sleep:add', log: full });
    },
    [memberId, sendEvent]
  );

  const deleteSleepLog = useCallback(
    (id: string) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, sleepLogs: prev.sleepLogs.filter((s) => s.id !== id) };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'sleep:delete', id });
    },
    [sendEvent]
  );

  const updateMedia = useCallback(
    (patch: Partial<MediaState>) => {
      const now = Date.now();
      setRoom((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          media: { ...prev.media, ...patch, updatedAt: now, updatedBy: memberId },
        };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'media:update', patch });
    },
    [memberId, sendEvent]
  );

  const sendMediaBurst = useCallback(
    (emoji: string) => {
      const burstId = makeId('br');
      setLastBurst({ burstId, emoji, senderId: memberId });
      sendEvent({ type: 'media:burst', emoji, senderId: memberId, burstId });
    },
    [memberId, sendEvent]
  );

  const addPlaylistTrack = useCallback(
    (title: string, artist: string, source: PlaylistSource, url: string) => {
      const track: PlaylistTrack = {
        id: makeId('pl'),
        title: title.trim() || 'Трек',
        artist: artist.trim() || (source === 'spotify' ? 'Spotify' : source === 'telegram' ? 'Telegram' : 'Аудіо'),
        source,
        url: url.trim(),
        addedBy: memberId,
        createdAt: Date.now(),
      };
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, playlist: [track, ...(prev.playlist || [])] };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'playlist:add', track });
      return track;
    },
    [memberId, sendEvent]
  );

  const deletePlaylistTrack = useCallback(
    (id: string) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          playlist: (prev.playlist || []).filter((x) => x.id !== id),
          media:
            prev.media.activePlaylistItemId === id
              ? { ...prev.media, activePlaylistItemId: null }
              : prev.media,
        };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'playlist:delete', id });
    },
    [sendEvent]
  );

  const setDailySong = useCallback(
    (entry: Omit<DailySongEntry, 'id' | 'memberId' | 'createdAt'>) => {
      const full: DailySongEntry = {
        ...entry,
        id: makeId('song'),
        memberId,
        createdAt: Date.now(),
      };
      setRoom((prev) => {
        if (!prev) return prev;
        const filtered = (prev.dailySongs || []).filter(
          (s) => !(s.memberId === memberId && s.date === full.date)
        );
        const next = { ...prev, dailySongs: [full, ...filtered] };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'song:set', entry: full });
    },
    [memberId, sendEvent]
  );

  const deleteDailySong = useCallback(
    (id: string) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, dailySongs: (prev.dailySongs || []).filter((s) => s.id !== id) };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'song:delete', id });
    },
    [sendEvent]
  );

  const addScheduleEntry = useCallback(
    (input: { dayOfWeek: number; startTime: string; endTime?: string; title: string; category: ScheduleCategory; note?: string }) => {
      const entry: ScheduleEntry = {
        id: makeId('sch'),
        ownerId: memberId,
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime || undefined,
        title: input.title.trim(),
        category: input.category,
        note: input.note?.trim() || '',
      };
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, schedule: [...(prev.schedule || []), entry] };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'schedule:add', entry });
    },
    [memberId, sendEvent]
  );

  const deleteScheduleEntry = useCallback(
    (id: string) => {
      const target = (room?.schedule || []).find((s) => s.id === id);
      if (!target || target.ownerId !== memberId) return;
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, schedule: (prev.schedule || []).filter((s) => s.id !== id) };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'schedule:delete', id });
    },
    [memberId, room?.schedule, sendEvent]
  );

  const sendCareNote = useCallback(
    (text: string, emoji = '🤍', season?: CareSeason) => {
      const clean = text.trim();
      if (!clean) return;
      const now = Date.now();
      const friendId: MemberId = memberId === 'a' ? 'b' : 'a';
      const note: CareNote = {
        id: makeId('care'),
        fromId: memberId,
        toId: friendId,
        text: clean,
        emoji,
        season,
        createdAt: now,
      };
      const chatMsg: ChatMessage = {
        id: `care-msg-${note.id}`,
        senderId: memberId,
        text: `${emoji} Турбота: ${clean}`,
        kind: 'nudge',
        nudgeKey: 'hug',
        reactions: {},
        createdAt: now,
      };

      const sent = sendEvent({ type: 'care:send', note });
      if (!sent) {
        const queue = readQueue(roomId);
        const queuedMsg: ChatMessage = { ...chatMsg, pending: true };
        writeQueue(roomId, [...queue, queuedMsg]);
        setPendingCount(queue.length + 1);
        setRoom((prev) => {
          if (!prev) return prev;
          const next = {
            ...prev,
            careNotes: [note, ...(prev.careNotes || [])].slice(0, 40),
            messages: prev.messages.some((m) => m.id === chatMsg.id)
              ? prev.messages
              : [...prev.messages, queuedMsg],
          };
          writeCachedRoom(next);
          return next;
        });
        return;
      }

      setRoom((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          careNotes: [note, ...(prev.careNotes || [])].slice(0, 40),
          messages: prev.messages.some((m) => m.id === chatMsg.id)
            ? prev.messages
            : [...prev.messages, chatMsg],
        };
        writeCachedRoom(next);
        return next;
      });
    },
    [memberId, roomId, sendEvent]
  );

  const updateDrawing = useCallback(
    (dataUrl: string | null) => {
      const drawing = { dataUrl, updatedBy: memberId, updatedAt: Date.now() };
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, drawing };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'drawing:update', dataUrl });
    },
    [memberId, sendEvent]
  );

  const addBucketItem = useCallback(
    (title: string, category: BucketCategory) => {
      const clean = title.trim();
      if (!clean) return;
      const item = {
        id: makeId('bk'),
        title: clean,
        category,
        addedBy: memberId,
        done: false,
        createdAt: Date.now(),
      };
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, bucketList: [item, ...prev.bucketList] };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'bucket:add', item });
    },
    [memberId, sendEvent]
  );

  const toggleBucketItem = useCallback(
    (id: string) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          bucketList: prev.bucketList.map((b) => (b.id === id ? { ...b, done: !b.done } : b)),
        };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'bucket:toggle', id });
    },
    [sendEvent]
  );

  const deleteBucketItem = useCallback(
    (id: string) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, bucketList: prev.bucketList.filter((b) => b.id !== id) };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'bucket:delete', id });
    },
    [sendEvent]
  );

  const addWishlistItem = useCallback(
    (title: string, note = '', link = '') => {
      const cleanTitle = title.trim();
      if (!cleanTitle) return;
      const cleanLink = link.trim();
      const safeLink = cleanLink && /^https?:\/\//i.test(cleanLink) ? cleanLink : '';
      const item: WishlistItem = {
        id: makeId('wish'),
        ownerId: memberId,
        title: cleanTitle,
        note: note.trim(),
        link: safeLink,
        reservedBy: null,
        createdAt: Date.now(),
      };
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...prev, wishlist: [item, ...(prev.wishlist || [])] };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'wishlist:add', item });
    },
    [memberId, sendEvent]
  );

  const toggleReserveWishlistItem = useCallback(
    (id: string) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          wishlist: (prev.wishlist || []).map((w) =>
            w.id === id && w.ownerId !== memberId
              ? { ...w, reservedBy: w.reservedBy === memberId ? null : memberId }
              : w
          ),
        };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'wishlist:toggle_reserve', id });
    },
    [memberId, sendEvent]
  );

  const deleteWishlistItem = useCallback(
    (id: string) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          wishlist: (prev.wishlist || []).filter((w) => w.id !== id),
        };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'wishlist:delete', id });
    },
    [sendEvent]
  );

  const updateRoomMeta = useCallback(
    (distanceKm?: number, startedAt?: string) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          distanceKm: distanceKm ?? prev.distanceKm,
          startedAt: startedAt ?? prev.startedAt,
        };
        writeCachedRoom(next);
        return next;
      });
      sendEvent({ type: 'room:meta', distanceKm, startedAt });
    },
    [sendEvent]
  );

  const pingActivity = useCallback(
    (at: number) => {
      sendEvent({ type: 'activity:ping', at });
    },
    [sendEvent]
  );

  const hydrateRoomState = useCallback((state: RoomState) => {
    setRoom(state);
    writeCachedRoom(state);
  }, []);

  const isPaired = Boolean(
    room &&
      Array.isArray(room.joinedSlots) &&
      room.joinedSlots.includes('a') &&
      room.joinedSlots.includes('b')
  );

  return {
    room,
    isPaired,
    hydrateRoomState,
    connected,
    effectiveOnline,
    offlineModeSimulated,
    setOfflineModeSimulated,
    pendingCount,
    lastBurst,
    lastNudge,
    lastIncomingMessage,
    lastCareNote,
    updateMember,
    interactPet,
    sendMessage,
    reactMessage,
    addMood,
    deleteMood,
    addSleepLog,
    deleteSleepLog,
    updateMedia,
    sendMediaBurst,
    addPlaylistTrack,
    deletePlaylistTrack,
    setDailySong,
    deleteDailySong,
    addScheduleEntry,
    deleteScheduleEntry,
    sendCareNote,
    updateDrawing,
    addBucketItem,
    toggleBucketItem,
    deleteBucketItem,
    addWishlistItem,
    toggleReserveWishlistItem,
    deleteWishlistItem,
    updateRoomMeta,
    pingActivity,
  };
}
