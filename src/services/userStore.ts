import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BADGE_DEFINITIONS,
  BLUEPRINT_LIMITS,
  EMPTY_CATEGORY_COUNTS,
  getBadgeProgress,
  sanitizeId,
  type ActivityCard,
  type BadgeDefinition,
  type CategoryName,
  type SavedCardRecord,
  type ThemeName,
  type UserProfileData,
} from '../types/bosluk';

const GUEST_PROFILE_KEY = 'bosluk_guest_profile_v2';
const GUEST_CARDS_KEY = 'bosluk_guest_saved_cards_v2';

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultProfile(
  uid = 'guest_user',
  username = 'Maceracı',
  email = '',
  theme: ThemeName = 'Gece Moru'
): UserProfileData {
  return {
    uid: sanitizeId(uid),
    username: username.trim().slice(0, BLUEPRINT_LIMITS.USERNAME_MAX) || 'Maceracı',
    email: email.trim().slice(0, BLUEPRINT_LIMITS.EMAIL_MAX),
    location: 'İstanbul, Türkiye',
    theme,
    xp: 0,
    maxXp: 100,
    level: 1,
    completedCount: 0,
    categoryCounts: { ...EMPTY_CATEGORY_COUNTS },
    streakDays: 1,
    lastActiveDate: getTodayIso(),
  };
}

// ==========================================
// GUEST LOCAL STORAGE HELPERS
// ==========================================

export function loadGuestProfile(): UserProfileData {
  try {
    const raw = localStorage.getItem(GUEST_PROFILE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<UserProfileData>;
    const base = createDefaultProfile();
    return {
      ...base,
      ...parsed,
      categoryCounts: {
        ...EMPTY_CATEGORY_COUNTS,
        ...(parsed.categoryCounts || {}),
      },
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveGuestProfile(profile: UserProfileData): void {
  try {
    localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export function loadGuestSavedCards(): Record<string, SavedCardRecord> {
  try {
    const raw = localStorage.getItem(GUEST_CARDS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, SavedCardRecord>;
  } catch {
    return {};
  }
}

export function saveGuestSavedCards(cards: Record<string, SavedCardRecord>): void {
  try {
    localStorage.setItem(GUEST_CARDS_KEY, JSON.stringify(cards));
  } catch {
    // Ignore storage errors
  }
}

// ==========================================
// GAMIFICATION & LEVEL CALCULATION
// ==========================================

export interface ProgressOutcome {
  nextProfile: UserProfileData;
  leveledUp: boolean;
  xpEarned: number;
  newlyUnlockedBadges: BadgeDefinition[];
}

export function applyCardCompletionProgress(
  profile: UserProfileData,
  category: CategoryName,
  xpEarned = 25
): ProgressOutcome {
  const prevUnlockedIds = new Set(
    BADGE_DEFINITIONS.filter((b) => getBadgeProgress(b, profile).unlocked).map((b) => b.id)
  );

  let nextXp = profile.xp + xpEarned;
  let nextLevel = profile.level;
  let nextMaxXp = profile.maxXp;
  let leveledUp = false;

  while (nextXp >= nextMaxXp && nextLevel < 999) {
    nextXp -= nextMaxXp;
    nextLevel += 1;
    nextMaxXp = Math.min(1000000, Math.round(nextMaxXp * 1.5));
    leveledUp = true;
  }

  const today = getTodayIso();
  let streakDays = profile.streakDays || 1;
  if (profile.lastActiveDate && profile.lastActiveDate !== today) {
    const last = new Date(profile.lastActiveDate);
    const now = new Date(today);
    const diffDays = Math.round((now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
    streakDays = diffDays === 1 ? streakDays + 1 : 1;
  }

  const nextCategoryCounts = {
    ...EMPTY_CATEGORY_COUNTS,
    ...profile.categoryCounts,
    [category]: Math.min(10000, (profile.categoryCounts[category] || 0) + 1),
  };

  const nextProfile: UserProfileData = {
    ...profile,
    xp: Math.min(1000000, nextXp),
    maxXp: nextMaxXp,
    level: nextLevel,
    completedCount: Math.min(100000, profile.completedCount + 1),
    categoryCounts: nextCategoryCounts,
    streakDays: Math.min(10000, streakDays),
    lastActiveDate: today,
  };

  const newlyUnlockedBadges = BADGE_DEFINITIONS.filter(
    (b) => !prevUnlockedIds.has(b.id) && getBadgeProgress(b, nextProfile).unlocked
  );

  return {
    nextProfile,
    leveledUp,
    xpEarned,
    newlyUnlockedBadges,
  };
}

// ==========================================
// FIRESTORE CRUD (SCHEMA-SYNCHRONIZED)
// ==========================================

export async function ensureFirestoreUserProfile(
  user: User,
  fallbackTheme: ThemeName
): Promise<UserProfileData> {
  const uid = sanitizeId(user.uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfileData>;
      return {
        ...createDefaultProfile(uid, user.displayName || 'Maceracı', user.email || '', fallbackTheme),
        ...data,
        uid,
        categoryCounts: {
          ...EMPTY_CATEGORY_COUNTS,
          ...(data.categoryCounts || {}),
        },
      };
    }

    const displayName = (
      user.displayName ||
      user.email?.split('@')[0] ||
      'Maceracı'
    )
      .trim()
      .slice(0, BLUEPRINT_LIMITS.USERNAME_MAX);

    const newProfile = createDefaultProfile(uid, displayName, user.email || '', fallbackTheme);

    await setDoc(ref, {
      uid: newProfile.uid,
      username: newProfile.username,
      email: newProfile.email,
      location: newProfile.location,
      theme: newProfile.theme,
      xp: newProfile.xp,
      maxXp: newProfile.maxXp,
      level: newProfile.level,
      completedCount: newProfile.completedCount,
      categoryCounts: newProfile.categoryCounts,
      streakDays: newProfile.streakDays,
      lastActiveDate: newProfile.lastActiveDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadFirestoreSavedCards(
  uid: string
): Promise<Record<string, SavedCardRecord>> {
  const safeUid = sanitizeId(uid);
  const colPath = `users/${safeUid}/savedCards`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'savedCards'),
      where('ownerId', '==', safeUid),
      limit(150)
    );
    const snap = await getDocs(q);
    const map: Record<string, SavedCardRecord> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data() as SavedCardRecord;
      map[data.cardId] = data;
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function updateFirestoreTheme(uid: string, theme: ThemeName): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      theme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateFirestoreProfileDetails(
  uid: string,
  username: string,
  location: string
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  const cleanUsername = username.trim().slice(0, BLUEPRINT_LIMITS.USERNAME_MAX) || 'Maceracı';
  const cleanLocation = location.trim().slice(0, BLUEPRINT_LIMITS.LOCATION_MAX);
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      username: cleanUsername,
      location: cleanLocation,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateFirestoreGamification(
  uid: string,
  profile: UserProfileData
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      xp: profile.xp,
      maxXp: profile.maxXp,
      level: profile.level,
      completedCount: profile.completedCount,
      categoryCounts: profile.categoryCounts,
      streakDays: profile.streakDays,
      lastActiveDate: profile.lastActiveDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function buildSanitizedCardPayload(
  uid: string,
  card: ActivityCard,
  isFavorite: boolean,
  isCompleted: boolean,
  completedAt: string
) {
  const safeUid = sanitizeId(uid);
  const safeCardId = sanitizeId(card.id);
  return {
    ownerId: safeUid,
    cardId: safeCardId,
    category: card.category,
    subCategory: card.subCategory.trim().slice(0, BLUEPRINT_LIMITS.SUBCATEGORY_MAX) || 'Genel',
    title: card.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX) || 'Aktivite Kartı',
    duration: card.duration.trim().slice(0, BLUEPRINT_LIMITS.DURATION_MAX) || '30-45 Dakika',
    summary: card.summary.trim().slice(0, BLUEPRINT_LIMITS.SUMMARY_MAX),
    backSummary: card.backSummary.trim().slice(0, BLUEPRINT_LIMITS.BACK_SUMMARY_MAX),
    poster: (card.poster || '').trim().slice(0, BLUEPRINT_LIMITS.POSTER_MAX),
    isFavorite,
    isCompleted,
    completedAt: completedAt.slice(0, 40),
  };
}

export async function toggleFirestoreFavorite(
  uid: string,
  card: ActivityCard,
  existingRecord?: SavedCardRecord
): Promise<SavedCardRecord | null> {
  const safeUid = sanitizeId(uid);
  const safeCardId = sanitizeId(card.id);
  const path = `users/${safeUid}/savedCards/${safeCardId}`;
  const ref = doc(db, 'users', safeUid, 'savedCards', safeCardId);

  try {
    if (!existingRecord) {
      const base = buildSanitizedCardPayload(safeUid, card, true, false, '');
      await setDoc(ref, {
        ...base,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return base;
    }

    const nextFav = !existingRecord.isFavorite;
    if (!nextFav && !existingRecord.isCompleted) {
      await deleteDoc(ref);
      return null;
    }

    await updateDoc(ref, {
      isFavorite: nextFav,
      updatedAt: serverTimestamp(),
    });
    return {
      ...existingRecord,
      isFavorite: nextFav,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markFirestoreCardCompleted(
  uid: string,
  card: ActivityCard,
  existingRecord?: SavedCardRecord
): Promise<SavedCardRecord> {
  const safeUid = sanitizeId(uid);
  const safeCardId = sanitizeId(card.id);
  const path = `users/${safeUid}/savedCards/${safeCardId}`;
  const ref = doc(db, 'users', safeUid, 'savedCards', safeCardId);
  const nowIso = new Date().toISOString();

  try {
    if (!existingRecord) {
      const base = buildSanitizedCardPayload(safeUid, card, false, true, nowIso);
      await setDoc(ref, {
        ...base,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return base;
    }

    if (existingRecord.isCompleted) {
      return existingRecord;
    }

    await updateDoc(ref, {
      isCompleted: true,
      completedAt: nowIso,
      updatedAt: serverTimestamp(),
    });

    return {
      ...existingRecord,
      isCompleted: true,
      completedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
