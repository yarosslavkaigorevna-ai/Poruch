import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  disableNetwork,
  doc,
  enableNetwork,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebaseConfig';
import { calculateCityDistanceKm } from '../lib/distance';
import { handleFirestoreError, OperationType } from '../lib/firebaseError';
import type {
  BucketCategory,
  BucketItem,
  CareNote,
  CareSeason,
  ChatMessage,
  DailySongEntry,
  MediaState,
  MemberId,
  MemberProfile,
  MoodEntry,
  MoodKey,
  NudgeKey,
  PetActionKey,
  PlaylistSource,
  PlaylistTrack,
  RoomState,
  ScheduleCategory,
  ScheduleEntry,
  SleepLog,
  WishlistItem,
} from '../types';

export interface MediaBurstEvent {
  emoji: string;
  senderId: MemberId;
  burstId: string;
  at: number;
}

export interface NudgeReceivedEvent {
  id: string;
  senderId: MemberId;
  key: NudgeKey;
  text: string;
  at: number;
}

interface FirestoreRoomDoc {
  roomId: string;
  participantUids?: string[];
  memberUidMap?: Record<MemberId, string>;
  joinedSlots?: MemberId[];
  members: Record<MemberId, MemberProfile>;
  media: MediaState;
  mediaBurst?: MediaBurstEvent | null;
  playlist?: PlaylistTrack[];
  dailySongs?: DailySongEntry[];
  schedule?: ScheduleEntry[];
  careNotes?: CareNote[];
  drawing?: { dataUrl: string | null; updatedBy: MemberId | null; updatedAt: number };
  bucketList?: BucketItem[];
  wishlist?: WishlistItem[];
  distanceKm: number;
  startedAt: string;
  updatedAt: number;
}

const MAX_LIST_ITEMS = 120;

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function cleanUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

const NUDGE_REACTIONS: Record<string, { emoji: string; text: string }> = {
  miss: { emoji: '🫶', text: 'Притулилась ближче й чекає на тебе' },
  attention: { emoji: '👀', text: 'Тихо тягнеться лапкою по увагу' },
  hug: { emoji: '🤍', text: 'Обіймає мʼякенько й гріється поруч' },
  thinking: { emoji: '☁️', text: 'Замислено дивиться у вікно' },
  photo: { emoji: '📸', text: 'Цікаво виглядає — хоче фото' },
  call: { emoji: '🎧', text: 'Вдягла навушники й чекає на дзвінок' },
};

export function useFirebaseRoomSync(
  roomId: string | null,
  memberId: MemberId,
  onProfileMirror?: (patch: Partial<Pick<MemberProfile, 'name' | 'gender' | 'birthday' | 'city' | 'timezone' | 'petName' | 'petKind' | 'userAvatarUrl' | 'petAvatarUrl'>>) => void
) {
  const [roomDoc, setRoomDoc] = useState<FirestoreRoomDoc | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [moods, setMoods] = useState<MoodEntry[]>([]);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([]);
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineModeSimulated, setOfflineModeSimulated] = useState(false);
  const [connected, setConnected] = useState(false);
  const [lastBurst, setLastBurst] = useState<MediaBurstEvent | null>(null);
  const [lastNudge, setLastNudge] = useState<NudgeReceivedEvent | null>(null);
  const [lastIncomingMessage, setLastIncomingMessage] = useState<ChatMessage | null>(null);
  const [lastCareNote, setLastCareNote] = useState<CareNote | null>(null);

  const initMessagesDoneRef = useRef(false);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const seenCareIdsRef = useRef<Set<string>>(new Set());
  const initCareDoneRef = useRef(false);
  const lastBurstIdRef = useRef<string | null>(null);

  const effectiveOnline = browserOnline && !offlineModeSimulated;

  // Browser online/offline tracking
  useEffect(() => {
    const onOn = () => setBrowserOnline(true);
    const onOff = () => setBrowserOnline(false);
    window.addEventListener('online', onOn);
    window.addEventListener('offline', onOff);
    return () => {
      window.removeEventListener('online', onOn);
      window.removeEventListener('offline', onOff);
    };
  }, []);

  // Optional simulated offline toggle using Firestore network control
  useEffect(() => {
    if (!db || !isFirebaseConfigured) return;
    if (offlineModeSimulated) {
      disableNetwork(db).catch(() => {});
      setConnected(false);
    } else {
      enableNetwork(db)
        .then(() => setConnected(true))
        .catch(() => {});
    }
  }, [offlineModeSimulated]);

  // Reset tracking refs when switching rooms
  useEffect(() => {
    initMessagesDoneRef.current = false;
    initCareDoneRef.current = false;
    seenMsgIdsRef.current = new Set();
    seenCareIdsRef.current = new Set();
    lastBurstIdRef.current = null;
    if (!roomId) {
      setRoomDoc(null);
      setMessages([]);
      setMoods([]);
      setSleepLogs([]);
    }
  }, [roomId]);

  // Real-time listener: main room document
  useEffect(() => {
    if (!db || !isFirebaseConfigured || !roomId) return;
    const ref = doc(db, 'rooms', roomId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as FirestoreRoomDoc;
        setRoomDoc(data);
        setConnected(!snap.metadata.fromCache || browserOnline);

        if (data.mediaBurst?.burstId && data.mediaBurst.burstId !== lastBurstIdRef.current) {
          lastBurstIdRef.current = data.mediaBurst.burstId;
          setLastBurst(data.mediaBurst);
        }

        const notes = Array.isArray(data.careNotes) ? data.careNotes : [];
        if (!initCareDoneRef.current) {
          notes.forEach((n) => seenCareIdsRef.current.add(n.id));
          initCareDoneRef.current = true;
        } else {
          for (const note of notes) {
            if (!seenCareIdsRef.current.has(note.id)) {
              seenCareIdsRef.current.add(note.id);
              if (note.fromId !== memberId) {
                setLastCareNote(note);
              }
            }
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `rooms/${roomId}`);
      }
    );
    return () => unsub();
  }, [roomId, memberId, browserOnline]);

  // Real-time listener: chat messages subcollection
  useEffect(() => {
    if (!db || !isFirebaseConfigured || !roomId) return;
    const q = query(
      collection(db, 'rooms', roomId, 'messages'),
      orderBy('createdAt', 'asc'),
      limitToLast(150)
    );
    const unsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        const list: ChatMessage[] = snap.docs.map((d) => {
          const raw = d.data() as ChatMessage;
          return {
            ...raw,
            id: d.id,
            reactions: raw.reactions || {},
            pending: d.metadata.hasPendingWrites,
          };
        });
        setMessages(list);

        if (!initMessagesDoneRef.current) {
          list.forEach((m) => seenMsgIdsRef.current.add(m.id));
          initMessagesDoneRef.current = true;
        } else {
          for (const m of list) {
            if (!seenMsgIdsRef.current.has(m.id)) {
              seenMsgIdsRef.current.add(m.id);
              if (m.senderId !== memberId) {
                setLastIncomingMessage(m);
                if (m.kind === 'nudge' && m.nudgeKey) {
                  setLastNudge({
                    id: m.id,
                    senderId: m.senderId,
                    key: m.nudgeKey,
                    text: m.text,
                    at: m.createdAt,
                  });
                }
              }
            }
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/messages`);
      }
    );
    return () => unsub();
  }, [roomId, memberId]);

  // Real-time listener: moods subcollection
  useEffect(() => {
    if (!db || !isFirebaseConfigured || !roomId) return;
    const q = query(
      collection(db, 'rooms', roomId, 'moods'),
      orderBy('createdAt', 'asc'),
      limitToLast(120)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMoods(snap.docs.map((d) => ({ ...(d.data() as MoodEntry), id: d.id })));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/moods`);
      }
    );
    return () => unsub();
  }, [roomId]);

  // Real-time listener: sleepLogs subcollection
  useEffect(() => {
    if (!db || !isFirebaseConfigured || !roomId) return;
    const q = query(
      collection(db, 'rooms', roomId, 'sleepLogs'),
      orderBy('bedtime', 'desc'),
      limit(90)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setSleepLogs(snap.docs.map((d) => ({ ...(d.data() as SleepLog), id: d.id })));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/sleepLogs`);
      }
    );
    return () => unsub();
  }, [roomId]);

  // Presence heartbeat
  useEffect(() => {
    if (!db || !isFirebaseConfigured || !roomId || offlineModeSimulated) return;
    const setPresence = (online: boolean) => {
      updateDoc(doc(db!, 'rooms', roomId), {
        [`members.${memberId}.online`]: online,
        [`members.${memberId}.lastSeen`]: Date.now(),
      }).catch(() => {});
    };

    setPresence(true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') setPresence(true);
    }, 45000);

    const onVisibility = () => {
      setPresence(document.visibilityState === 'visible');
    };
    const onBeforeUnload = () => {
      setPresence(false);
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [roomId, memberId, offlineModeSimulated]);

  // Combine into RoomState shape expected by all UI components
  const room: RoomState | null = useMemo(() => {
    if (!roomDoc) return null;
    const now = Date.now();
    const markOnline = (m: MemberProfile): MemberProfile => ({
      ...m,
      online: Boolean(m.online && now - (m.lastSeen || 0) < 150_000),
    });
    return {
      roomId: roomDoc.roomId,
      joinedSlots: roomDoc.joinedSlots || ['a', 'b'],
      members: {
        a: markOnline(roomDoc.members.a),
        b: markOnline(roomDoc.members.b),
      },
      messages,
      moods,
      sleepLogs,
      media: roomDoc.media,
      playlist: roomDoc.playlist || [],
      dailySongs: roomDoc.dailySongs || [],
      schedule: roomDoc.schedule || [],
      careNotes: roomDoc.careNotes || [],
      drawing: roomDoc.drawing || { dataUrl: null, updatedBy: null, updatedAt: 0 },
      bucketList: roomDoc.bucketList || [],
      wishlist: roomDoc.wishlist || [],
      distanceKm: roomDoc.distanceKm || 0,
      startedAt: roomDoc.startedAt || new Date().toISOString().slice(0, 10),
      updatedAt: roomDoc.updatedAt || now,
    };
  }, [roomDoc, messages, moods, sleepLogs]);

  const pendingCount = useMemo(
    () => messages.filter((m) => m.pending).length,
    [messages]
  );

  const isPaired = Boolean(
    room &&
      Array.isArray(room.joinedSlots) &&
      room.joinedSlots.includes('a') &&
      room.joinedSlots.includes('b')
  );

  // Actions
  const updateMember = useCallback(
    (patch: Partial<Omit<MemberProfile, 'id' | 'online'>>) => {
      if (!db || !roomId) return;
      const now = Date.now();
      const updates: Record<string, unknown> = {
        [`members.${memberId}.lastSeen`]: now,
        [`members.${memberId}.online`]: true,
        updatedAt: now,
      };
      for (const [k, v] of Object.entries(patch)) {
        if (v !== undefined) {
          updates[`members.${memberId}.${k}`] = v;
        }
      }
      updateDoc(doc(db, 'rooms', roomId), updates).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
      });

      // Mirror basic identity fields to users/{uid} so re-login keeps updated info
      if (onProfileMirror) {
        const mirror: Record<string, unknown> = {};
        for (const k of ['name', 'gender', 'birthday', 'city', 'timezone', 'petName', 'petKind', 'userAvatarUrl', 'petAvatarUrl'] as const) {
          if (patch[k] !== undefined) mirror[k] = patch[k];
        }
        if (Object.keys(mirror).length > 0) {
          onProfileMirror(mirror);
        }
      }

      // Recompute real km distance if city changed
      if (typeof patch.city === 'string' && roomDoc) {
        const friendId: MemberId = memberId === 'a' ? 'b' : 'a';
        const friendCity = roomDoc.members[friendId]?.city || '';
        calculateCityDistanceKm(patch.city, friendCity).then((km) => {
          if (db && roomId) {
            updateDoc(doc(db, 'rooms', roomId), { distanceKm: km }).catch(() => {});
          }
        });
      }
    },
    [roomId, memberId, roomDoc, onProfileMirror]
  );

  const interactPet = useCallback(
    (targetId: MemberId, action: PetActionKey) => {
      if (!db || !roomId || !roomDoc) return;
      if (targetId === memberId) return; // Only pet/feed friend's pet
      const target = roomDoc.members[targetId];
      const now = Date.now();
      const updates: Record<string, unknown> = { updatedAt: now };
      if (action === 'pet') {
        updates[`members.${targetId}.petAffection`] = Math.min(100, (target.petAffection ?? 70) + 6);
        updates[`members.${targetId}.petReaction`] = {
          key: 'pet',
          emoji: '🤍',
          text: target.petKind === 'cat' ? 'Тихенько мурчить від погладжувань' : 'Радісно махає хвостиком',
          fromId: memberId,
          at: now,
        };
      } else {
        updates[`members.${targetId}.petEnergy`] = Math.min(100, (target.petEnergy ?? 70) + 8);
        updates[`members.${targetId}.petAffection`] = Math.min(100, (target.petAffection ?? 70) + 4);
        updates[`members.${targetId}.petReaction`] = {
          key: 'treat',
          emoji: '🍵',
          text: 'Смакує гостинець і дякує лапкою',
          fromId: memberId,
          at: now,
        };
      }
      updateDoc(doc(db, 'rooms', roomId), updates).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
      });
    },
    [roomId, memberId, roomDoc]
  );

  const sendMessage = useCallback(
    (text: string, opts?: { kind?: 'text' | 'nudge'; nudgeKey?: NudgeKey; replyToId?: string }) => {
      const clean = text.trim();
      if (!clean || !db || !roomId) return;
      const now = Date.now();
      const id = makeId('msg');
      const msg: Omit<ChatMessage, 'pending'> = cleanUndefined({
        id,
        senderId: memberId,
        text: clean.slice(0, 1000),
        kind: opts?.kind === 'nudge' ? 'nudge' : 'text',
        nudgeKey: opts?.nudgeKey,
        replyToId: opts?.replyToId,
        reactions: {},
        createdAt: now,
      });

      const batch = writeBatch(db);
      batch.set(doc(db, 'rooms', roomId, 'messages', id), msg);

      // Automatically react friend's pet on nudges
      if (msg.kind === 'nudge' && msg.nudgeKey && roomDoc) {
        const friendId: MemberId = memberId === 'a' ? 'b' : 'a';
        const rx = NUDGE_REACTIONS[msg.nudgeKey];
        if (rx) {
          const friendAffection = roomDoc.members[friendId]?.petAffection ?? 70;
          batch.update(doc(db, 'rooms', roomId), {
            [`members.${friendId}.petReaction`]: {
              key: msg.nudgeKey,
              emoji: rx.emoji,
              text: rx.text,
              fromId: memberId,
              at: now,
            },
            [`members.${friendId}.petAffection`]: Math.min(100, friendAffection + 3),
            updatedAt: now,
          });
        }
      }

      batch.commit().catch((err) => {
        handleFirestoreError(err, OperationType.WRITE, `rooms/${roomId}/messages/${id}`);
      });
    },
    [roomId, memberId, roomDoc]
  );

  const reactMessage = useCallback(
    (messageId: string, emoji: string) => {
      if (!db || !roomId) return;
      const target = messages.find((m) => m.id === messageId);
      const existing = target?.reactions?.[emoji] || [];
      const hasMine = existing.includes(memberId);
      updateDoc(doc(db, 'rooms', roomId, 'messages', messageId), {
        [`reactions.${emoji}`]: hasMine ? arrayRemove(memberId) : arrayUnion(memberId),
      }).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}/messages/${messageId}`);
      });
    },
    [roomId, memberId, messages]
  );

  const addMood = useCallback(
    (mood: MoodKey, note: string) => {
      if (!db || !roomId) return;
      const id = makeId('mood');
      const entry: MoodEntry = {
        id,
        memberId,
        mood,
        note: note.trim().slice(0, 180),
        createdAt: Date.now(),
      };
      setDoc(doc(db, 'rooms', roomId, 'moods', id), entry).catch((err) => {
        handleFirestoreError(err, OperationType.CREATE, `rooms/${roomId}/moods/${id}`);
      });
    },
    [roomId, memberId]
  );

  const deleteMood = useCallback(
    (id: string) => {
      if (!db || !roomId) return;
      const target = moods.find((m) => m.id === id);
      if (target && target.memberId !== memberId) return;
      deleteDoc(doc(db, 'rooms', roomId, 'moods', id)).catch((err) => {
        handleFirestoreError(err, OperationType.DELETE, `rooms/${roomId}/moods/${id}`);
      });
    },
    [roomId, memberId, moods]
  );

  const addSleepLog = useCallback(
    (log: Omit<SleepLog, 'id' | 'memberId'>) => {
      if (!db || !roomId) return;
      const id = makeId('slp');
      const entry: SleepLog = {
        ...log,
        id,
        memberId,
        note: (log.note || '').slice(0, 140),
      };
      setDoc(doc(db, 'rooms', roomId, 'sleepLogs', id), entry).catch((err) => {
        handleFirestoreError(err, OperationType.CREATE, `rooms/${roomId}/sleepLogs/${id}`);
      });
    },
    [roomId, memberId]
  );

  const deleteSleepLog = useCallback(
    (id: string) => {
      if (!db || !roomId) return;
      const target = sleepLogs.find((l) => l.id === id);
      if (target && target.memberId !== memberId) return;
      deleteDoc(doc(db, 'rooms', roomId, 'sleepLogs', id)).catch((err) => {
        handleFirestoreError(err, OperationType.DELETE, `rooms/${roomId}/sleepLogs/${id}`);
      });
    },
    [roomId, memberId, sleepLogs]
  );

  const updateMedia = useCallback(
    (patch: Partial<MediaState>) => {
      if (!db || !roomId) return;
      const now = Date.now();
      const updates: Record<string, unknown> = {
        'media.updatedAt': now,
        'media.updatedBy': memberId,
        updatedAt: now,
      };
      for (const [k, v] of Object.entries(patch)) {
        if (v !== undefined) updates[`media.${k}`] = v;
      }
      updateDoc(doc(db, 'rooms', roomId), updates).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
      });
    },
    [roomId, memberId]
  );

  const sendMediaBurst = useCallback(
    (emoji: string) => {
      if (!db || !roomId) return;
      const burst: MediaBurstEvent = {
        emoji: emoji.slice(0, 8),
        senderId: memberId,
        burstId: makeId('burst'),
        at: Date.now(),
      };
      setLastBurst(burst);
      lastBurstIdRef.current = burst.burstId;
      updateDoc(doc(db, 'rooms', roomId), { mediaBurst: burst }).catch(() => {});
    },
    [roomId, memberId]
  );

  const addPlaylistTrack = useCallback(
    (title: string, artist: string, source: PlaylistSource, url: string): PlaylistTrack => {
      const track: PlaylistTrack = {
        id: makeId('trk'),
        title: title.trim().slice(0, 80) || 'Новий трек',
        artist: artist.trim().slice(0, 60) || '',
        source,
        url: url.trim().slice(0, 500),
        addedBy: memberId,
        createdAt: Date.now(),
      };
      if (db && roomId) {
        const nextList = [...(roomDoc?.playlist || []), track].slice(-MAX_LIST_ITEMS);
        updateDoc(doc(db, 'rooms', roomId), { playlist: nextList, updatedAt: Date.now() }).catch(
          (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
        );
      }
      return track;
    },
    [roomId, memberId, roomDoc?.playlist]
  );

  const deletePlaylistTrack = useCallback(
    (id: string) => {
      if (!db || !roomId) return;
      const nextList = (roomDoc?.playlist || []).filter((t) => t.id !== id);
      updateDoc(doc(db, 'rooms', roomId), { playlist: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, roomDoc?.playlist]
  );

  const setDailySong = useCallback(
    (entry: Omit<DailySongEntry, 'id' | 'memberId' | 'createdAt'>) => {
      if (!db || !roomId) return;
      const song: DailySongEntry = {
        id: makeId('song'),
        memberId,
        date: entry.date,
        title: entry.title.trim().slice(0, 100),
        artist: entry.artist.trim().slice(0, 80),
        url: entry.url.trim().slice(0, 500),
        source: entry.source,
        note: (entry.note || '').trim().slice(0, 160),
        createdAt: Date.now(),
      };
      const filtered = (roomDoc?.dailySongs || []).filter(
        (s) => !(s.memberId === memberId && s.date === song.date)
      );
      const nextList = [song, ...filtered].slice(0, 60);
      updateDoc(doc(db, 'rooms', roomId), { dailySongs: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, memberId, roomDoc?.dailySongs]
  );

  const deleteDailySong = useCallback(
    (id: string) => {
      if (!db || !roomId) return;
      const target = (roomDoc?.dailySongs || []).find((s) => s.id === id);
      if (!target || target.memberId !== memberId) return;
      const nextList = (roomDoc?.dailySongs || []).filter((s) => s.id !== id);
      updateDoc(doc(db, 'rooms', roomId), { dailySongs: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, memberId, roomDoc?.dailySongs]
  );

  const addScheduleEntry = useCallback(
    (input: { dayOfWeek: number; startTime: string; endTime?: string; title: string; category: ScheduleCategory; note?: string }) => {
      if (!db || !roomId) return;
      const entry: ScheduleEntry = cleanUndefined({
        id: makeId('sch'),
        ownerId: memberId,
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime || undefined,
        title: input.title.trim().slice(0, 100),
        category: input.category,
        note: (input.note || '').trim().slice(0, 140),
      });
      const nextList = [...(roomDoc?.schedule || []), entry].slice(-140);
      updateDoc(doc(db, 'rooms', roomId), { schedule: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, memberId, roomDoc?.schedule]
  );

  const deleteScheduleEntry = useCallback(
    (id: string) => {
      if (!db || !roomId) return;
      const target = (roomDoc?.schedule || []).find((s) => s.id === id);
      if (!target || target.ownerId !== memberId) return;
      const nextList = (roomDoc?.schedule || []).filter((s) => s.id !== id);
      updateDoc(doc(db, 'rooms', roomId), { schedule: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, memberId, roomDoc?.schedule]
  );

  const sendCareNote = useCallback(
    (text: string, emoji = '🤍', season?: CareSeason) => {
      const clean = text.trim().slice(0, 180);
      if (!clean || !db || !roomId) return;
      const now = Date.now();
      const friendId: MemberId = memberId === 'a' ? 'b' : 'a';
      const note: CareNote = {
        id: makeId('care'),
        fromId: memberId,
        toId: friendId,
        text: clean,
        emoji: emoji.slice(0, 8),
        season: season || 'any',
        createdAt: now,
      };
      const chatId = `care-msg-${note.id}`;
      const chatMsg: Omit<ChatMessage, 'pending'> = {
        id: chatId,
        senderId: memberId,
        text: `${note.emoji} Турбота: ${clean}`,
        kind: 'nudge',
        nudgeKey: 'hug',
        reactions: {},
        createdAt: now,
      };
      seenCareIdsRef.current.add(note.id);
      seenMsgIdsRef.current.add(chatId);

      const nextNotes = [...(roomDoc?.careNotes || []), note].slice(-60);
      const batch = writeBatch(db);
      batch.update(doc(db, 'rooms', roomId), { careNotes: nextNotes, updatedAt: now });
      batch.set(doc(db, 'rooms', roomId, 'messages', chatId), chatMsg);
      batch.commit().catch((err) => {
        handleFirestoreError(err, OperationType.WRITE, `rooms/${roomId}/careNotes`);
      });
    },
    [roomId, memberId, roomDoc?.careNotes]
  );

  const updateDrawing = useCallback(
    (dataUrl: string | null) => {
      if (!db || !roomId) return;
      if (dataUrl && dataUrl.length > 350_000) return; // keep Firestore doc safely under 1MB
      const now = Date.now();
      updateDoc(doc(db, 'rooms', roomId), {
        drawing: { dataUrl, updatedBy: memberId, updatedAt: now },
        updatedAt: now,
      }).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
      });
    },
    [roomId, memberId]
  );

  const addBucketItem = useCallback(
    (title: string, category: BucketCategory) => {
      if (!db || !roomId) return;
      const item: BucketItem = {
        id: makeId('bkt'),
        title: title.trim().slice(0, 140),
        category,
        addedBy: memberId,
        done: false,
        createdAt: Date.now(),
      };
      const nextList = [...(roomDoc?.bucketList || []), item].slice(-MAX_LIST_ITEMS);
      updateDoc(doc(db, 'rooms', roomId), { bucketList: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, memberId, roomDoc?.bucketList]
  );

  const toggleBucketItem = useCallback(
    (id: string) => {
      if (!db || !roomId) return;
      const nextList = (roomDoc?.bucketList || []).map((b) =>
        b.id === id ? { ...b, done: !b.done } : b
      );
      updateDoc(doc(db, 'rooms', roomId), { bucketList: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, roomDoc?.bucketList]
  );

  const deleteBucketItem = useCallback(
    (id: string) => {
      if (!db || !roomId) return;
      const nextList = (roomDoc?.bucketList || []).filter((b) => b.id !== id);
      updateDoc(doc(db, 'rooms', roomId), { bucketList: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, roomDoc?.bucketList]
  );

  const addWishlistItem = useCallback(
    (title: string, note: string, link: string) => {
      if (!db || !roomId) return;
      const item: WishlistItem = {
        id: makeId('wish'),
        ownerId: memberId,
        title: title.trim().slice(0, 120),
        note: note.trim().slice(0, 200),
        link: link.trim().slice(0, 500),
        reservedBy: null,
        createdAt: Date.now(),
      };
      const nextList = [...(roomDoc?.wishlist || []), item].slice(-80);
      updateDoc(doc(db, 'rooms', roomId), { wishlist: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, memberId, roomDoc?.wishlist]
  );

  const toggleReserveWishlistItem = useCallback(
    (id: string) => {
      if (!db || !roomId) return;
      const nextList = (roomDoc?.wishlist || []).map((w) => {
        if (w.id !== id) return w;
        if (w.ownerId === memberId) return w; // Surprise-safe: owner cannot see/toggle own reservation
        if (w.reservedBy && w.reservedBy !== memberId) return w;
        return { ...w, reservedBy: w.reservedBy === memberId ? null : memberId };
      });
      updateDoc(doc(db, 'rooms', roomId), { wishlist: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, memberId, roomDoc?.wishlist]
  );

  const deleteWishlistItem = useCallback(
    (id: string) => {
      if (!db || !roomId) return;
      const target = (roomDoc?.wishlist || []).find((w) => w.id === id);
      if (!target || target.ownerId !== memberId) return;
      const nextList = (roomDoc?.wishlist || []).filter((w) => w.id !== id);
      updateDoc(doc(db, 'rooms', roomId), { wishlist: nextList, updatedAt: Date.now() }).catch(
        (err) => handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`)
      );
    },
    [roomId, memberId, roomDoc?.wishlist]
  );

  const updateRoomMeta = useCallback(
    (distanceKm?: number, startedAt?: string) => {
      if (!db || !roomId) return;
      const updates: Record<string, unknown> = { updatedAt: Date.now() };
      if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
        updates.distanceKm = Math.max(0, Math.min(25000, Math.round(distanceKm)));
      }
      if (typeof startedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(startedAt)) {
        updates.startedAt = startedAt;
      }
      updateDoc(doc(db, 'rooms', roomId), updates).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
      });
    },
    [roomId]
  );

  const pingActivity = useCallback(
    (at: number) => {
      if (!db || !roomId) return;
      updateDoc(doc(db, 'rooms', roomId), {
        [`members.${memberId}.lastActivityAt`]: at,
        [`members.${memberId}.lastSeen`]: at,
      }).catch(() => {});
    },
    [roomId, memberId]
  );

  return {
    room,
    isPaired,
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
