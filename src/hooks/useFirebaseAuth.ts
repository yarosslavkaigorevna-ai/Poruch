import { useCallback, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebaseConfig';
import { calculateCityDistanceKm, generateFriendCode, normalizeInviteCode } from '../lib/distance';
import { handleFirestoreError, OperationType, translateAuthError } from '../lib/firebaseError';
import type {
  AppLanguage,
  MemberGender,
  MemberId,
  MemberProfile,
  PetKind,
  RoomState,
} from '../types';

export interface UserAccountDoc {
  uid: string;
  email: string;
  inviteCode: string;
  roomId: string | null;
  memberSlot: MemberId | null;
  name: string;
  gender: MemberGender;
  birthday: string;
  city: string;
  timezone: string;
  petName: string;
  petKind: PetKind;
  userAvatarUrl?: string | null;
  petAvatarUrl?: string | null;
  language: AppLanguage;
  createdAt: number;
  updatedAt: number;
}

export interface InviteCodeDoc {
  code: string;
  ownerUid: string;
  ownerName: string;
  ownerGender: MemberGender;
  ownerBirthday: string;
  ownerCity: string;
  ownerTimezone: string;
  ownerPetName: string;
  ownerPetKind: PetKind;
  ownerUserAvatarUrl: string | null;
  ownerPetAvatarUrl: string | null;
  roomId: string | null;
  pairedWithUid: string | null;
  createdAt: number;
}

export interface RegisterInput {
  name: string;
  gender: MemberGender;
  birthday: string;
  city: string;
  timezone: string;
  petName: string;
  petKind: PetKind;
  email: string;
  password: string;
  language: AppLanguage;
  autoJoinCode?: string;
}

function buildInitialMember(
  slot: MemberId,
  data: {
    name: string;
    petName: string;
    petKind: PetKind;
    gender: MemberGender;
    birthday: string;
    city: string;
    timezone: string;
    userAvatarUrl?: string | null;
    petAvatarUrl?: string | null;
  },
  now: number
): MemberProfile {
  return {
    id: slot,
    name: data.name.trim() || (slot === 'a' ? 'Учасник 1' : 'Учасник 2'),
    petName: data.petName.trim() || (data.petKind === 'cat' ? 'Юна' : 'Морі'),
    petKind: data.petKind,
    userAvatarUrl: data.userAvatarUrl ?? null,
    petAvatarUrl: data.petAvatarUrl ?? null,
    status: 'free',
    statusNote:
      data.gender === 'female' ? 'Приєдналась до Poruch' : 'Приєднався до Poruch',
    city: data.city.trim() || 'Київ',
    timezone: data.timezone || 'Europe/Kyiv',
    birthday: data.birthday || '',
    gender: data.gender,
    lastSeen: now,
    isSleeping: false,
    sleepStartedAt: null,
    lastActivityAt: now,
    online: true,
    petAffection: 76,
    petEnergy: 82,
    petReaction: null,
  };
}

async function allocateUniqueInviteCode(): Promise<string> {
  if (!db) return generateFriendCode();
  for (let i = 0; i < 8; i++) {
    const code = generateFriendCode();
    try {
      const snap = await getDoc(doc(db, 'inviteCodes', code));
      if (!snap.exists()) return code;
    } catch {
      return code;
    }
  }
  return generateFriendCode();
}

export function useFirebaseAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserAccountDoc | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!isFirebaseConfigured);
  const [busy, setBusy] = useState(false);

  // Listen to Firebase Auth state
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Listen to own user profile document
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user) return;
    const ref = doc(db, 'users', user.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserAccountDoc);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      }
    );
    return () => unsub();
  }, [user]);

  // While unpaired, watch own inviteCode doc so when friend joins, this device immediately unlocks the shared room!
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user || !profile || profile.roomId || !profile.inviteCode) {
      return;
    }
    const codeRef = doc(db, 'inviteCodes', profile.inviteCode);
    const unsub = onSnapshot(
      codeRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as InviteCodeDoc;
        if (data.roomId && !profile.roomId) {
          updateDoc(doc(db!, 'users', user.uid), {
            roomId: data.roomId,
            memberSlot: 'a',
            updatedAt: Date.now(),
          }).catch((err) => {
            handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
          });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `inviteCodes/${profile.inviteCode}`);
      }
    );
    return () => unsub();
  }, [user, profile?.inviteCode, profile?.roomId]);

  const joinByCodeInternal = useCallback(
    async (myProfile: UserAccountDoc, rawCode: string): Promise<{ ok: boolean; error?: string; roomId?: string }> => {
      if (!db) return { ok: false, error: 'Firebase не налаштовано.' };
      const code = normalizeInviteCode(rawCode);
      if (code.replace(/-/g, '').length < 4) {
        return { ok: false, error: 'Введи коректний код друга (наприклад, H42-V9G).' };
      }
      if (code === myProfile.inviteCode) {
        return { ok: false, error: 'Це твій власний код — введи код друга.' };
      }

      try {
        const inviteRef = doc(db, 'inviteCodes', code);
        const inviteSnap = await getDoc(inviteRef);
        if (!inviteSnap.exists()) {
          return { ok: false, error: 'Друга з таким кодом не знайдено. Перевір код.' };
        }
        const invite = inviteSnap.data() as InviteCodeDoc;
        if (invite.ownerUid === myProfile.uid) {
          return { ok: false, error: 'Це твій власний код — введи код друга.' };
        }
        if (invite.roomId && invite.pairedWithUid && invite.pairedWithUid !== myProfile.uid) {
          return { ok: false, error: 'Цей код уже використано для іншої пари.' };
        }

        const roomId = invite.roomId || code;
        const now = Date.now();
        const distanceKm = await calculateCityDistanceKm(invite.ownerCity, myProfile.city);
        const todayIso = new Date().toISOString().slice(0, 10);

        const roomDoc: Omit<RoomState, 'messages' | 'moods' | 'sleepLogs'> & {
          participantUids: string[];
          memberUidMap: Record<MemberId, string>;
          createdAt: number;
          mediaBurst: null;
        } = {
          roomId,
          participantUids: [invite.ownerUid, myProfile.uid],
          memberUidMap: { a: invite.ownerUid, b: myProfile.uid },
          joinedSlots: ['a', 'b'],
          distanceKm,
          startedAt: todayIso,
          createdAt: now,
          updatedAt: now,
          members: {
            a: buildInitialMember(
              'a',
              {
                name: invite.ownerName,
                petName: invite.ownerPetName,
                petKind: invite.ownerPetKind,
                gender: invite.ownerGender,
                birthday: invite.ownerBirthday,
                city: invite.ownerCity,
                timezone: invite.ownerTimezone,
                userAvatarUrl: invite.ownerUserAvatarUrl,
                petAvatarUrl: invite.ownerPetAvatarUrl,
              },
              now
            ),
            b: buildInitialMember(
              'b',
              {
                name: myProfile.name,
                petName: myProfile.petName,
                petKind: myProfile.petKind,
                gender: myProfile.gender,
                birthday: myProfile.birthday,
                city: myProfile.city,
                timezone: myProfile.timezone,
                userAvatarUrl: myProfile.userAvatarUrl,
                petAvatarUrl: myProfile.petAvatarUrl,
              },
              now
            ),
          },
          media: {
            mode: 'music',
            trackId: 'rainy-cafe',
            activePlaylistItemId: null,
            videoUrl: '',
            videoTitle: 'Вечірній кінозал',
            isPlaying: false,
            positionSec: 0,
            updatedAt: now,
            updatedBy: 'b',
          },
          mediaBurst: null,
          playlist: [],
          dailySongs: [],
          schedule: [],
          careNotes: [],
          drawing: { dataUrl: null, updatedBy: null, updatedAt: 0 },
          bucketList: [],
          wishlist: [],
        };

        const batch = writeBatch(db);
        if (!invite.roomId) {
          batch.set(doc(db, 'rooms', roomId), roomDoc);
        }
        batch.update(inviteRef, {
          roomId,
          pairedWithUid: myProfile.uid,
        });
        batch.update(doc(db, 'users', myProfile.uid), {
          roomId,
          memberSlot: 'b',
          updatedAt: now,
        });
        await batch.commit();

        return { ok: true, roomId };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `inviteCodes/${code}`);
        return { ok: false, error: 'Не вдалося приєднатися. Перевір підключення й правила Firestore.' };
      }
    },
    []
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<{ ok: boolean; error?: string }> => {
      if (!auth || !db) {
        return { ok: false, error: 'Спочатку додай ключі Firebase у src/firebaseConfig.ts.' };
      }
      setBusy(true);
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          input.email.trim(),
          input.password
        );
        const uid = cred.user.uid;
        const inviteCode = await allocateUniqueInviteCode();
        const now = Date.now();

        const userDoc: UserAccountDoc = {
          uid,
          email: input.email.trim().toLowerCase(),
          inviteCode,
          roomId: null,
          memberSlot: null,
          name: input.name.trim(),
          gender: input.gender,
          birthday: input.birthday || '',
          city: input.city.trim() || 'Київ',
          timezone: input.timezone || 'Europe/Kyiv',
          petName: input.petName.trim() || (input.petKind === 'cat' ? 'Юна' : 'Морі'),
          petKind: input.petKind,
          userAvatarUrl: null,
          petAvatarUrl: null,
          language: input.language,
          createdAt: now,
          updatedAt: now,
        };

        const inviteDoc: InviteCodeDoc = {
          code: inviteCode,
          ownerUid: uid,
          ownerName: userDoc.name,
          ownerGender: userDoc.gender,
          ownerBirthday: userDoc.birthday,
          ownerCity: userDoc.city,
          ownerTimezone: userDoc.timezone,
          ownerPetName: userDoc.petName,
          ownerPetKind: userDoc.petKind,
          ownerUserAvatarUrl: null,
          ownerPetAvatarUrl: null,
          roomId: null,
          pairedWithUid: null,
          createdAt: now,
        };

        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid), userDoc);
        batch.set(doc(db, 'inviteCodes', inviteCode), inviteDoc);
        await batch.commit();

        setProfile(userDoc);

        if (input.autoJoinCode) {
          const joined = await joinByCodeInternal(userDoc, input.autoJoinCode);
          if (!joined.ok && joined.error) {
            // Account created cleanly; let user retry joining on pairing screen
            return { ok: true, error: joined.error };
          }
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: translateAuthError(err) };
      } finally {
        setBusy(false);
      }
    },
    [joinByCodeInternal]
  );

  const login = useCallback(async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
    if (!auth) {
      return { ok: false, error: 'Спочатку додай ключі Firebase у src/firebaseConfig.ts.' };
    }
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: translateAuthError(err) };
    } finally {
      setBusy(false);
    }
  }, []);

  const joinByCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'Профіль ще завантажується.' };
      setBusy(true);
      try {
        return await joinByCodeInternal(profile, rawCode);
      } finally {
        setBusy(false);
      }
    },
    [profile, joinByCodeInternal]
  );

  const updateAccountProfile = useCallback(
    async (patch: Partial<Pick<UserAccountDoc, 'name' | 'gender' | 'birthday' | 'city' | 'timezone' | 'petName' | 'petKind' | 'userAvatarUrl' | 'petAvatarUrl' | 'language'>>) => {
      if (!db || !user || !profile) return;
      const now = Date.now();
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', user.uid), {
          ...patch,
          updatedAt: now,
        });
        if (profile.inviteCode && !profile.roomId) {
          const invitePatch: Record<string, unknown> = {};
          if (patch.name !== undefined) invitePatch.ownerName = patch.name;
          if (patch.gender !== undefined) invitePatch.ownerGender = patch.gender;
          if (patch.birthday !== undefined) invitePatch.ownerBirthday = patch.birthday;
          if (patch.city !== undefined) invitePatch.ownerCity = patch.city;
          if (patch.timezone !== undefined) invitePatch.ownerTimezone = patch.timezone;
          if (patch.petName !== undefined) invitePatch.ownerPetName = patch.petName;
          if (patch.petKind !== undefined) invitePatch.ownerPetKind = patch.petKind;
          if (patch.userAvatarUrl !== undefined) invitePatch.ownerUserAvatarUrl = patch.userAvatarUrl;
          if (patch.petAvatarUrl !== undefined) invitePatch.ownerPetAvatarUrl = patch.petAvatarUrl;
          if (Object.keys(invitePatch).length > 0) {
            batch.update(doc(db, 'inviteCodes', profile.inviteCode), invitePatch);
          }
        }
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user, profile]
  );

  const logout = useCallback(async () => {
    if (!auth) return;
    if (db && profile?.roomId && profile.memberSlot) {
      try {
        await updateDoc(doc(db, 'rooms', profile.roomId), {
          [`members.${profile.memberSlot}.online`]: false,
          [`members.${profile.memberSlot}.lastSeen`]: Date.now(),
        });
      } catch {
        // ignore network errors on sign out
      }
    }
    try {
      await signOut(auth);
      setUser(null);
      setProfile(null);
    } catch (err) {
      console.error('Sign out error:', err);
    }
  }, [profile]);

  const soloMemberProfile: MemberProfile | null = profile
    ? buildInitialMember(
        profile.memberSlot || 'a',
        {
          name: profile.name,
          petName: profile.petName,
          petKind: profile.petKind,
          gender: profile.gender,
          birthday: profile.birthday,
          city: profile.city,
          timezone: profile.timezone,
          userAvatarUrl: profile.userAvatarUrl,
          petAvatarUrl: profile.petAvatarUrl,
        },
        profile.updatedAt || Date.now()
      )
    : null;

  return {
    isConfigured: isFirebaseConfigured,
    authReady,
    user,
    profile,
    soloMemberProfile,
    busy,
    register,
    login,
    joinByCode,
    updateAccountProfile,
    logout,
  };
}
