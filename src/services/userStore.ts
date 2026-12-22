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
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  ADMIN_EMAIL,
  BADGE_DEFINITIONS,
  BLUEPRINT_LIMITS,
  EMPTY_CATEGORY_COUNTS,
  THEME_OPTIONS,
  getBadgeProgress,
  sanitizeId,
  type ActivityCard,
  type BadgeDefinition,
  type CategoryName,
  type ContactMessageRecord,
  type SavedCardRecord,
  type ThemeName,
  type UserProfileData,
  type WordleLeaderboardEntry,
} from '../types/bosluk';

const GUEST_PROFILE_KEY = 'bosluk_guest_profile_v2';
const GUEST_CARDS_KEY = 'bosluk_guest_saved_cards_v2';
const ACTIVE_THEME_KEY = 'bosluk_active_theme_v1';
const CUSTOM_THEME_KEY = 'bosluk_theme_custom_v1';

export function isValidThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && THEME_OPTIONS.some((t) => t.name === value);
}

export function hasCustomThemePref(): boolean {
  try {
    return localStorage.getItem(CUSTOM_THEME_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveCustomThemePref(isCustom: boolean): void {
  try {
    if (isCustom) {
      localStorage.setItem(CUSTOM_THEME_KEY, '1');
    } else {
      localStorage.removeItem(CUSTOM_THEME_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedTheme(fallback: ThemeName = 'Orijinal Krem'): ThemeName {
  try {
    const direct = localStorage.getItem(ACTIVE_THEME_KEY);
    if (isValidThemeName(direct)) return direct;
    const rawGuest = localStorage.getItem(GUEST_PROFILE_KEY);
    if (rawGuest) {
      const parsed = JSON.parse(rawGuest) as Partial<UserProfileData>;
      if (isValidThemeName(parsed.theme)) return parsed.theme;
    }
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

export function saveSavedTheme(theme: ThemeName): void {
  try {
    localStorage.setItem(ACTIVE_THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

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
  theme: ThemeName = 'Orijinal Krem',
  hasCustomTheme = false
): UserProfileData {
  return {
    uid: sanitizeId(uid),
    username: username.trim().slice(0, BLUEPRINT_LIMITS.USERNAME_MAX) || 'Maceracı',
    email: email.trim().slice(0, BLUEPRINT_LIMITS.EMAIL_MAX),
    location: 'İstanbul, Türkiye',
    theme,
    hasCustomTheme,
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
      theme: isValidThemeName(parsed.theme) ? parsed.theme : base.theme,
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
  xpEarned = 25,
  savedCards?: Record<string, SavedCardRecord>
): ProgressOutcome {
  const prevUnlockedIds = new Set(
    BADGE_DEFINITIONS.filter((b) => getBadgeProgress(b, profile, savedCards).unlocked).map(
      (b) => b.id
    )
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
    (b) => !prevUnlockedIds.has(b.id) && getBadgeProgress(b, nextProfile, savedCards).unlocked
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
  fallbackTheme: ThemeName,
  fallbackHasCustomTheme = false
): Promise<UserProfileData> {
  const uid = sanitizeId(user.uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfileData>;
      // Legacy accounts created before hasCustomTheme: treat Orijinal Krem as default, any other saved theme as custom
      const resolvedCustom =
        typeof data.hasCustomTheme === 'boolean'
          ? data.hasCustomTheme
          : isValidThemeName(data.theme) && data.theme !== 'Orijinal Krem';
      return {
        ...createDefaultProfile(
          uid,
          user.displayName || 'Maceracı',
          user.email || '',
          fallbackTheme,
          resolvedCustom
        ),
        ...data,
        uid,
        hasCustomTheme: resolvedCustom,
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

    const newProfile = createDefaultProfile(
      uid,
      displayName,
      user.email || '',
      fallbackTheme,
      fallbackHasCustomTheme
    );

    await setDoc(ref, {
      uid: newProfile.uid,
      username: newProfile.username,
      email: newProfile.email,
      location: newProfile.location,
      theme: newProfile.theme,
      hasCustomTheme: Boolean(newProfile.hasCustomTheme),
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

export async function updateFirestoreTheme(
  uid: string,
  theme: ThemeName,
  hasCustomTheme = true
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      theme,
      hasCustomTheme: Boolean(hasCustomTheme),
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

// ==========================================
// CONTACT MESSAGES (COFFEE SUPPORT INBOX)
// ==========================================

export function isDeveloperAdmin(user: User | null): boolean {
  return Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}

export async function submitContactMessage(
  user: User,
  senderName: string,
  coffeeType: ContactMessageRecord['coffeeType'],
  message: string
): Promise<ContactMessageRecord> {
  const safeUid = sanitizeId(user.uid);
  const messageId = sanitizeId(`msg_${Date.now()}_${safeUid.slice(0, 8)}`);
  const path = `contactMessages/${messageId}`;
  const cleanName = senderName.trim().slice(0, BLUEPRINT_LIMITS.SENDER_NAME_MAX) || 'Misafir';
  const cleanMsg = message.trim().slice(0, BLUEPRINT_LIMITS.CONTACT_MESSAGE_MAX) || 'Bir kahve desteği!';
  const cleanEmail = (user.email || '').trim().slice(0, BLUEPRINT_LIMITS.EMAIL_MAX);

  try {
    await setDoc(doc(db, 'contactMessages', messageId), {
      messageId,
      senderUid: safeUid,
      senderName: cleanName,
      senderEmail: cleanEmail,
      coffeeType,
      message: cleanMsg,
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      messageId,
      senderUid: safeUid,
      senderName: cleanName,
      senderEmail: cleanEmail,
      coffeeType,
      message: cleanMsg,
      status: 'new',
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadContactMessages(user: User): Promise<ContactMessageRecord[]> {
  const isAdmin = isDeveloperAdmin(user);
  const safeUid = sanitizeId(user.uid);
  const colPath = 'contactMessages';
  try {
    const q = isAdmin
      ? query(collection(db, 'contactMessages'), limit(80))
      : query(
          collection(db, 'contactMessages'),
          where('senderUid', '==', safeUid),
          limit(30)
        );
    const snap = await getDocs(q);
    const rows: ContactMessageRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const ts = data.createdAt as { toDate?: () => Date } | undefined;
      rows.push({
        messageId: String(data.messageId || docSnap.id),
        senderUid: String(data.senderUid || ''),
        senderName: String(data.senderName || ''),
        senderEmail: String(data.senderEmail || ''),
        coffeeType: (data.coffeeType as ContactMessageRecord['coffeeType']) || 'Türk Kahvesi',
        message: String(data.message || ''),
        status: (data.status as ContactMessageRecord['status']) || 'new',
        createdAtIso: ts?.toDate ? ts.toDate().toISOString() : undefined,
      });
    });
    return rows.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function markContactMessageStatus(
  messageId: string,
  status: 'read' | 'archived'
): Promise<void> {
  const safeId = sanitizeId(messageId);
  const path = `contactMessages/${safeId}`;
  try {
    await updateDoc(doc(db, 'contactMessages', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeContactMessage(messageId: string): Promise<void> {
  const safeId = sanitizeId(messageId);
  const path = `contactMessages/${safeId}`;
  try {
    await deleteDoc(doc(db, 'contactMessages', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// DAILY WORDLE LEADERBOARD & FRIEND CODES
// ==========================================

export function deriveFriendCode(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  }
  const code = (hash % 9000 + 1000).toString(10);
  const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const c1 = alpha[hash % alpha.length];
  const c2 = alpha[(hash >> 5) % alpha.length];
  return `BSL-${c1}${c2}${code}`;
}

export async function syncWordleLeaderboardEntry(
  user: User,
  entry: Omit<WordleLeaderboardEntry, 'uid' | 'isPublic'>
): Promise<WordleLeaderboardEntry> {
  const safeUid = sanitizeId(user.uid);
  const path = `wordleLeaderboard/${safeUid}`;
  const ref = doc(db, 'wordleLeaderboard', safeUid);
  const cleanUsername = entry.username.trim().slice(0, BLUEPRINT_LIMITS.USERNAME_MAX) || 'Oyuncu';
  const cleanCode = entry.friendCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16) || deriveFriendCode(safeUid);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      const payload = {
        uid: safeUid,
        username: cleanUsername,
        friendCode: cleanCode,
        isPublic: true,
        dailyScore: Math.min(5000, Math.max(0, Math.round(entry.dailyScore))),
        totalScore: Math.min(10000000, Math.max(0, Math.round(entry.totalScore))),
        totalWins: Math.min(100000, Math.max(0, Math.round(entry.totalWins))),
        gamesPlayed: Math.min(100000, Math.max(0, Math.round(entry.gamesPlayed))),
        currentStreak: Math.min(10000, Math.max(0, Math.round(entry.currentStreak))),
        bestStreak: Math.min(10000, Math.max(0, Math.round(entry.bestStreak))),
        lastPlayedDate: entry.lastPlayedDate.slice(0, 20),
        lastAttempts: Math.min(6, Math.max(0, Math.round(entry.lastAttempts))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return { ...payload };
    }

    const prevData = existingSnap.data() as Partial<WordleLeaderboardEntry>;
    const immutableCode = prevData.friendCode || cleanCode;
    await updateDoc(ref, {
      username: cleanUsername,
      isPublic: true,
      dailyScore: Math.min(5000, Math.max(0, Math.round(entry.dailyScore))),
      totalScore: Math.min(10000000, Math.max(0, Math.round(entry.totalScore))),
      totalWins: Math.min(100000, Math.max(0, Math.round(entry.totalWins))),
      gamesPlayed: Math.min(100000, Math.max(0, Math.round(entry.gamesPlayed))),
      currentStreak: Math.min(10000, Math.max(0, Math.round(entry.currentStreak))),
      bestStreak: Math.min(10000, Math.max(0, Math.round(entry.bestStreak))),
      lastPlayedDate: entry.lastPlayedDate.slice(0, 20),
      lastAttempts: Math.min(6, Math.max(0, Math.round(entry.lastAttempts))),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: safeUid,
      username: cleanUsername,
      friendCode: immutableCode,
      isPublic: true,
      dailyScore: entry.dailyScore,
      totalScore: entry.totalScore,
      totalWins: entry.totalWins,
      gamesPlayed: entry.gamesPlayed,
      currentStreak: entry.currentStreak,
      bestStreak: entry.bestStreak,
      lastPlayedDate: entry.lastPlayedDate,
      lastAttempts: entry.lastAttempts,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadGlobalWordleLeaderboard(): Promise<WordleLeaderboardEntry[]> {
  if (!auth.currentUser) return [];
  const colPath = 'wordleLeaderboard';
  try {
    const q = query(
      collection(db, 'wordleLeaderboard'),
      where('isPublic', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    const rows: WordleLeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as WordleLeaderboardEntry;
      rows.push(d);
    });
    return rows.sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
      return b.totalWins - a.totalWins;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}
