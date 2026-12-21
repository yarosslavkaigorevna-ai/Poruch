export type MemberId = 'a' | 'b';

export type AppLanguage = 'uk' | 'ru' | 'en' | 'pl';

export type MemberGender = 'female' | 'male';

export type AvailabilityStatus = 'free' | 'school' | 'busy' | 'commute' | 'sleep' | 'talk' | 'offended';

export type PetKind = 'shiba' | 'cat';

export type MoodKey = 'calm' | 'joy' | 'warm' | 'tired' | 'anxious' | 'sad' | 'inspired';

export type NudgeKey = 'miss' | 'attention' | 'hug' | 'thinking' | 'photo' | 'call';

export type PetActionKey = 'pet' | 'treat';

export type BucketCategory = 'movie' | 'music' | 'plan' | 'talk';

export type ScheduleCategory = 'school' | 'extra' | 'study' | 'sport' | 'other';

export type CareSeason = 'winter' | 'spring' | 'summer' | 'autumn' | 'any';

export interface PetReaction {
  key: NudgeKey | PetActionKey;
  emoji: string;
  text: string;
  fromId: MemberId;
  at: number;
}

export interface MemberProfile {
  id: MemberId;
  name: string;
  petName: string;
  petKind: PetKind;
  userAvatarUrl?: string | null;
  petAvatarUrl?: string | null;
  status: AvailabilityStatus;
  statusNote: string;
  offendedReason?: string;
  city: string;
  timezone: string;
  birthday?: string;
  gender?: MemberGender;
  lastSeen: number;
  isSleeping: boolean;
  sleepStartedAt: number | null;
  lastActivityAt: number;
  online: boolean;
  accentHex?: string;
  petAffection?: number;
  petEnergy?: number;
  petReaction?: PetReaction | null;
}

export type PlaylistSource = 'spotify' | 'telegram' | 'audio' | 'ambient';

export interface PlaylistTrack {
  id: string;
  title: string;
  artist: string;
  source: PlaylistSource;
  url: string;
  addedBy: MemberId;
  createdAt: number;
}

export interface DailySongEntry {
  id: string;
  memberId: MemberId;
  date: string; // YYYY-MM-DD
  title: string;
  artist: string;
  url: string;
  source: 'telegram' | 'spotify' | 'youtube' | 'audio';
  note?: string;
  createdAt: number;
}

export interface ScheduleEntry {
  id: string;
  ownerId: MemberId;
  dayOfWeek: number; // 1=Mon .. 7=Sun
  startTime: string; // HH:MM
  endTime?: string; // HH:MM
  title: string;
  category: ScheduleCategory;
  note?: string;
}

export interface CareNote {
  id: string;
  fromId: MemberId;
  toId: MemberId;
  text: string;
  emoji: string;
  season?: CareSeason;
  createdAt: number;
}

export interface SharedDrawingState {
  dataUrl: string | null;
  updatedBy: MemberId | null;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: MemberId;
  text: string;
  kind: 'text' | 'nudge' | 'system';
  nudgeKey?: NudgeKey;
  replyToId?: string;
  reactions: Record<string, MemberId[]>;
  createdAt: number;
  pending?: boolean;
}

export interface MoodEntry {
  id: string;
  memberId: MemberId;
  mood: MoodKey;
  note: string;
  createdAt: number;
}

export interface SleepLog {
  id: string;
  memberId: MemberId;
  bedtime: number;
  wakeTime: number;
  quality: 1 | 2 | 3 | 4 | 5;
  source: 'auto' | 'manual' | 'quick';
  note: string;
}

export interface MediaState {
  mode: 'music' | 'video';
  trackId: string;
  activePlaylistItemId?: string | null;
  videoUrl: string;
  videoTitle: string;
  isPlaying: boolean;
  positionSec: number;
  updatedAt: number;
  updatedBy: MemberId;
}

export interface BucketItem {
  id: string;
  title: string;
  category: BucketCategory;
  addedBy: MemberId;
  done: boolean;
  createdAt: number;
}

export interface WishlistItem {
  id: string;
  ownerId: MemberId;
  title: string;
  note?: string;
  link?: string;
  reservedBy: MemberId | null;
  createdAt: number;
}

export interface RoomState {
  roomId: string;
  joinedSlots?: MemberId[];
  members: Record<MemberId, MemberProfile>;
  messages: ChatMessage[];
  moods: MoodEntry[];
  sleepLogs: SleepLog[];
  media: MediaState;
  playlist: PlaylistTrack[];
  dailySongs?: DailySongEntry[];
  schedule?: ScheduleEntry[];
  careNotes?: CareNote[];
  drawing?: SharedDrawingState;
  bucketList: BucketItem[];
  wishlist?: WishlistItem[];
  distanceKm: number;
  startedAt: string;
  updatedAt: number;
}

export type ClientEvent =
  | { type: 'room:join'; roomId: string; memberId: MemberId }
  | { type: 'member:update'; patch: Partial<Omit<MemberProfile, 'id' | 'online'>> }
  | { type: 'pet:interact'; targetId: MemberId; action: PetActionKey }
  | { type: 'chat:send'; message: Omit<ChatMessage, 'pending'> }
  | { type: 'chat:react'; messageId: string; emoji: string; memberId: MemberId }
  | { type: 'mood:add'; entry: MoodEntry }
  | { type: 'mood:delete'; id: string }
  | { type: 'sleep:add'; log: SleepLog }
  | { type: 'sleep:delete'; id: string }
  | { type: 'media:update'; patch: Partial<MediaState> }
  | { type: 'media:burst'; emoji: string; senderId: MemberId; burstId: string }
  | { type: 'playlist:add'; track: PlaylistTrack }
  | { type: 'playlist:delete'; id: string }
  | { type: 'song:set'; entry: DailySongEntry }
  | { type: 'song:delete'; id: string }
  | { type: 'schedule:add'; entry: ScheduleEntry }
  | { type: 'schedule:delete'; id: string }
  | { type: 'care:send'; note: CareNote }
  | { type: 'drawing:update'; dataUrl: string | null }
  | { type: 'bucket:add'; item: BucketItem }
  | { type: 'bucket:toggle'; id: string }
  | { type: 'bucket:delete'; id: string }
  | { type: 'wishlist:add'; item: WishlistItem }
  | { type: 'wishlist:toggle_reserve'; id: string }
  | { type: 'wishlist:delete'; id: string }
  | { type: 'room:meta'; distanceKm?: number; startedAt?: string }
  | { type: 'activity:ping'; at: number }
  | { type: 'chat:sync_batch'; messages: Array<Omit<ChatMessage, 'pending'>> };

export type ServerEvent =
  | { type: 'room:init'; state: RoomState; onlineSlots: MemberId[] }
  | { type: 'room:paired'; joinedSlots: MemberId[]; state: RoomState }
  | { type: 'presence:update'; onlineSlots: MemberId[]; memberId: MemberId; online: boolean; lastSeen: number }
  | { type: 'member:updated'; member: MemberProfile }
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'chat:reacted'; messageId: string; reactions: Record<string, MemberId[]> }
  | { type: 'mood:added'; entry: MoodEntry }
  | { type: 'mood:deleted'; id: string }
  | { type: 'sleep:added'; log: SleepLog }
  | { type: 'sleep:deleted'; id: string }
  | { type: 'media:updated'; media: MediaState }
  | { type: 'media:burst'; emoji: string; senderId: MemberId; burstId: string }
  | { type: 'playlist:added'; track: PlaylistTrack }
  | { type: 'playlist:deleted'; id: string }
  | { type: 'song:updated'; entry: DailySongEntry }
  | { type: 'song:deleted'; id: string }
  | { type: 'schedule:added'; entry: ScheduleEntry }
  | { type: 'schedule:deleted'; id: string }
  | { type: 'care:sent'; note: CareNote }
  | { type: 'drawing:updated'; drawing: SharedDrawingState }
  | { type: 'bucket:added'; item: BucketItem }
  | { type: 'bucket:toggled'; id: string; done: boolean }
  | { type: 'bucket:deleted'; id: string }
  | { type: 'wishlist:added'; item: WishlistItem }
  | { type: 'wishlist:updated'; item: WishlistItem }
  | { type: 'wishlist:deleted'; id: string }
  | { type: 'room:meta_updated'; distanceKm: number; startedAt: string }
  | { type: 'error'; message: string };
