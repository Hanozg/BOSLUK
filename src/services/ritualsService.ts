import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  sanitizeId,
  type CampfireAnswerRecord,
  type CampfireQuestionRecord,
  type CampfireReactionType,
  type DailyGuessQuestionRecord,
  type DailyGuessResultRecord,
  type FocusModeType,
  type FocusSessionRecord,
  type GratitudeJarNoteRecord,
  type UserProfileData,
  type WeeklyChallengeRecord,
} from '../types/bosluk';
import { getIsoWeekKey, getTodayIso } from '../utils/date';

const LOCAL_KEYS = {
  FOCUS: 'bosluk_guest_focus_sessions_v1',
  GUESS: 'bosluk_guest_daily_guess_v1',
  JAR: 'bosluk_guest_gratitude_jar_v1',
  WEEKLY: 'bosluk_guest_weekly_challenges_v1',
  CAMPFIRE_ANSWERS: 'bosluk_guest_campfire_answers_v1',
  CAMPFIRE_REACTIONS: 'bosluk_campfire_reactions_v1',
  MEMORY_BEST: 'bosluk_memory_best_v1',
  MEMORY_DAILY: 'bosluk_memory_daily_v1',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function tsToMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function createEmptyWeeklyChallenge(weekKey = getIsoWeekKey()): WeeklyChallengeRecord {
  return {
    weekKey,
    cardsDone: 0,
    jarDays: 0,
    focusDone: 0,
    bonusClaimed: false,
    updatedAtMs: Date.now(),
  };
}

// ==========================================
// Central Bonus XP Persistence (/users/{uid})
// ==========================================
export async function awardProfileBonusXp(
  uid: string,
  nextProfile: Pick<UserProfileData, 'xp' | 'maxXp' | 'level'>
): Promise<void> {
  await updateDoc(doc(db, 'users', uid), {
    xp: nextProfile.xp,
    maxXp: nextProfile.maxXp,
    level: nextProfile.level,
    updatedAt: serverTimestamp(),
  });
}

// ==========================================
// Focus Brew Sessions (/users/{uid}/focusSessions)
// ==========================================
export function loadGuestFocusSessions(): FocusSessionRecord[] {
  return readJson<FocusSessionRecord[]>(LOCAL_KEYS.FOCUS, []);
}

export function saveGuestFocusSession(record: FocusSessionRecord): FocusSessionRecord[] {
  const next = [record, ...loadGuestFocusSessions()].slice(0, 60);
  writeJson(LOCAL_KEYS.FOCUS, next);
  return next;
}

export function subscribeFocusSessions(
  uid: string,
  onChange: (sessions: FocusSessionRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'focusSessions'),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FocusSessionRecord[] = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          sessionId: String(data.sessionId || d.id),
          dateKey: String(data.dateKey || ''),
          mode: (data.mode === 'tea' || data.mode === 'coffee' ? data.mode : 'custom') as FocusModeType,
          durationMinutes: Number(data.durationMinutes || 15),
          xpEarned: Number(data.xpEarned || 0),
          createdAtMs: tsToMs(data.createdAt),
        });
      });
      onChange(list);
    },
    (err) => onError?.(err)
  );
}

export async function recordFocusSession(
  uid: string,
  params: { mode: FocusModeType; durationMinutes: number; xpEarned: number; dateKey?: string }
): Promise<FocusSessionRecord> {
  const safeMinutes = Math.max(1, Math.min(60, Math.round(params.durationMinutes)));
  const safeXp = Math.max(0, Math.min(40, Math.round(params.xpEarned)));
  const dateKey = params.dateKey || getTodayIso();
  const sessionId = sanitizeId(`foc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);

  await setDoc(doc(db, 'users', uid, 'focusSessions', sessionId), {
    sessionId,
    dateKey,
    mode: params.mode,
    durationMinutes: safeMinutes,
    xpEarned: safeXp,
    createdAt: serverTimestamp(),
  });

  return {
    sessionId,
    dateKey,
    mode: params.mode,
    durationMinutes: safeMinutes,
    xpEarned: safeXp,
    createdAtMs: Date.now(),
  };
}

// ==========================================
// Calm Memory Game Local Stats (No Server Needed)
// ==========================================
export function getMemoryBestMoves(sizeKey: '4x3' | '4x4'): number | null {
  const map = readJson<Record<string, number>>(LOCAL_KEYS.MEMORY_BEST, {});
  return typeof map[sizeKey] === 'number' && map[sizeKey] > 0 ? map[sizeKey] : null;
}

export function saveMemoryBestMoves(sizeKey: '4x3' | '4x4', moves: number): number {
  const map = readJson<Record<string, number>>(LOCAL_KEYS.MEMORY_BEST, {});
  const prev = map[sizeKey];
  const nextBest = typeof prev === 'number' && prev > 0 ? Math.min(prev, moves) : moves;
  writeJson(LOCAL_KEYS.MEMORY_BEST, { ...map, [sizeKey]: nextBest });
  return nextBest;
}

export function getMemoryRoundsToday(dateKey = getTodayIso()): number {
  const data = readJson<{ dateKey: string; count: number }>(LOCAL_KEYS.MEMORY_DAILY, {
    dateKey,
    count: 0,
  });
  return data.dateKey === dateKey ? data.count : 0;
}

export function incrementMemoryRoundsToday(dateKey = getTodayIso()): number {
  const nextCount = getMemoryRoundsToday(dateKey) + 1;
  writeJson(LOCAL_KEYS.MEMORY_DAILY, { dateKey, count: nextCount });
  return nextCount;
}

// ==========================================
// 3 İpucunda Bil (/users/{uid}/dailyGuess & /dailyGuessQuestions)
// ==========================================
export function loadGuestDailyGuessResult(dateKey: string): DailyGuessResultRecord | null {
  const map = readJson<Record<string, DailyGuessResultRecord>>(LOCAL_KEYS.GUESS, {});
  return map[dateKey] || null;
}

export function saveGuestDailyGuessResult(result: DailyGuessResultRecord): void {
  const map = readJson<Record<string, DailyGuessResultRecord>>(LOCAL_KEYS.GUESS, {});
  map[result.dateKey] = result;
  writeJson(LOCAL_KEYS.GUESS, map);
}

export function subscribeDailyGuessResult(
  uid: string,
  dateKey: string,
  onChange: (result: DailyGuessResultRecord | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid, 'dailyGuess', dateKey),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      const data = snap.data();
      onChange({
        dateKey: String(data.dateKey || dateKey),
        questionId: String(data.questionId || ''),
        won: Boolean(data.won),
        cluesUsed: Math.max(1, Math.min(3, Number(data.cluesUsed || 1))) as 1 | 2 | 3,
        guessedText: String(data.guessedText || ''),
        xpEarned: Number(data.xpEarned || 0),
        createdAtMs: tsToMs(data.createdAt),
      });
    },
    (err) => onError?.(err)
  );
}

export async function saveDailyGuessResult(
  uid: string,
  result: Omit<DailyGuessResultRecord, 'createdAtMs'>
): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'dailyGuess', result.dateKey), {
    dateKey: result.dateKey,
    questionId: result.questionId.slice(0, 80),
    won: result.won,
    cluesUsed: Math.max(1, Math.min(3, Math.round(result.cluesUsed))),
    guessedText: result.guessedText.slice(0, 120),
    xpEarned: Math.max(0, Math.min(40, Math.round(result.xpEarned))),
    createdAt: serverTimestamp(),
  });
}

export function subscribeDailyGuessQuestions(
  onChange: (items: DailyGuessQuestionRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'dailyGuessQuestions'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: DailyGuessQuestionRecord[] = [];
      snap.forEach((d) => {
        const data = d.data();
        const cluesArr = Array.isArray(data.clues) ? data.clues.map(String) : [];
        const rawCat = String(data.category || '');
        const parsedCat = (
          rawCat === 'Müzik' ||
          rawCat === 'Edebiyat' ||
          rawCat === 'Sinema & Dizi' ||
          rawCat === 'Kitap' ||
          rawCat === 'Dizi' ||
          rawCat === 'Film'
            ? rawCat
            : 'Sinema & Dizi'
        ) as DailyGuessQuestionRecord['category'];
        list.push({
          questionId: String(data.questionId || d.id),
          category: parsedCat,
          title: String(data.title || ''),
          clues: [cluesArr[0] || '', cluesArr[1] || '', cluesArr[2] || ''],
          aliases: Array.isArray(data.aliases) ? data.aliases.map(String).slice(0, 10) : [],
          dateKey: String(data.dateKey || ''),
          updatedByUid: String(data.updatedByUid || ''),
          updatedAtMs: tsToMs(data.updatedAt),
        });
      });
      list.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
      onChange(list);
    },
    (err) => onError?.(err)
  );
}

export async function saveDailyGuessQuestion(
  adminUid: string,
  item: Omit<DailyGuessQuestionRecord, 'updatedByUid' | 'updatedAtMs'>
): Promise<void> {
  const id = sanitizeId(item.questionId || `dg_${Date.now()}`);
  await setDoc(doc(db, 'dailyGuessQuestions', id), {
    questionId: id,
    category: item.category,
    title: item.title.trim().slice(0, 120),
    clues: [
      (item.clues[0] || '').trim().slice(0, 220),
      (item.clues[1] || '').trim().slice(0, 220),
      (item.clues[2] || '').trim().slice(0, 220),
    ],
    aliases: item.aliases
      .map((a) => a.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 10),
    dateKey: item.dateKey.trim(),
    updatedByUid: adminUid,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteDailyGuessQuestion(questionId: string): Promise<void> {
  await deleteDoc(doc(db, 'dailyGuessQuestions', sanitizeId(questionId)));
}

// ==========================================
// Mutluluk Kavanozu (/users/{uid}/gratitudeJar)
// ==========================================
export function loadGuestGratitudeJar(): GratitudeJarNoteRecord[] {
  return readJson<GratitudeJarNoteRecord[]>(LOCAL_KEYS.JAR, []);
}

export function addGuestGratitudeJarNote(text: string, dateKey = getTodayIso()): {
  record: GratitudeJarNoteRecord;
  notes: GratitudeJarNoteRecord[];
} {
  const record: GratitudeJarNoteRecord = {
    noteId: sanitizeId(`jar_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
    text: text.trim().slice(0, 240),
    dateKey,
    createdAtMs: Date.now(),
  };
  const next = [record, ...loadGuestGratitudeJar()].slice(0, 120);
  writeJson(LOCAL_KEYS.JAR, next);
  return { record, notes: next };
}

export function deleteGuestGratitudeJarNote(noteId: string): GratitudeJarNoteRecord[] {
  const next = loadGuestGratitudeJar().filter((n) => n.noteId !== noteId);
  writeJson(LOCAL_KEYS.JAR, next);
  return next;
}

export function subscribeGratitudeJar(
  uid: string,
  onChange: (notes: GratitudeJarNoteRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'gratitudeJar'),
    orderBy('createdAt', 'desc'),
    limit(120)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: GratitudeJarNoteRecord[] = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          noteId: String(data.noteId || d.id),
          text: String(data.text || ''),
          dateKey: String(data.dateKey || ''),
          createdAtMs: tsToMs(data.createdAt),
        });
      });
      onChange(list);
    },
    (err) => onError?.(err)
  );
}

export async function addGratitudeJarNote(
  uid: string,
  text: string,
  dateKey = getTodayIso()
): Promise<GratitudeJarNoteRecord> {
  const noteId = sanitizeId(`jar_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const cleanText = text.trim().slice(0, 240);
  await setDoc(doc(db, 'users', uid, 'gratitudeJar', noteId), {
    noteId,
    text: cleanText,
    dateKey,
    createdAt: serverTimestamp(),
  });
  return {
    noteId,
    text: cleanText,
    dateKey,
    createdAtMs: Date.now(),
  };
}

export async function deleteGratitudeJarNote(uid: string, noteId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'gratitudeJar', sanitizeId(noteId)));
}

// ==========================================
// Haftalık Hedefler (/users/{uid}/weeklyChallenges)
// ==========================================
export function loadGuestWeeklyChallenges(): Record<string, WeeklyChallengeRecord> {
  return readJson<Record<string, WeeklyChallengeRecord>>(LOCAL_KEYS.WEEKLY, {});
}

export function saveGuestWeeklyChallenge(record: WeeklyChallengeRecord): Record<string, WeeklyChallengeRecord> {
  const next = { ...loadGuestWeeklyChallenges(), [record.weekKey]: record };
  writeJson(LOCAL_KEYS.WEEKLY, next);
  return next;
}

export function subscribeWeeklyChallenges(
  uid: string,
  onChange: (records: Record<string, WeeklyChallengeRecord>) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'weeklyChallenges'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, WeeklyChallengeRecord> = {};
      snap.forEach((d) => {
        const data = d.data();
        const wk = String(data.weekKey || d.id);
        map[wk] = {
          weekKey: wk,
          cardsDone: Number(data.cardsDone || 0),
          jarDays: Number(data.jarDays || 0),
          focusDone: Number(data.focusDone || 0),
          bonusClaimed: Boolean(data.bonusClaimed),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      onChange(map);
    },
    (err) => onError?.(err)
  );
}

export async function upsertWeeklyChallenge(
  uid: string,
  next: WeeklyChallengeRecord
): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'weeklyChallenges', next.weekKey), {
    weekKey: next.weekKey,
    cardsDone: Math.max(0, Math.min(100, Math.round(next.cardsDone))),
    jarDays: Math.max(0, Math.min(7, Math.round(next.jarDays))),
    focusDone: Math.max(0, Math.min(100, Math.round(next.focusDone))),
    bonusClaimed: Boolean(next.bonusClaimed),
    updatedAt: serverTimestamp(),
  });
}

// ==========================================
// Gece Lambası / Kamp Ateşi (/campfire & /campfireQuestions)
// ==========================================
export function subscribeCampfireQuestions(
  onChange: (items: CampfireQuestionRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'campfireQuestions'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: CampfireQuestionRecord[] = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          dateKey: String(data.dateKey || d.id),
          question: String(data.question || ''),
          updatedByUid: String(data.updatedByUid || ''),
          updatedAtMs: tsToMs(data.updatedAt),
        });
      });
      list.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
      onChange(list);
    },
    (err) => onError?.(err)
  );
}

export async function saveCampfireQuestion(
  adminUid: string,
  dateKey: string,
  question: string
): Promise<void> {
  await setDoc(doc(db, 'campfireQuestions', dateKey), {
    dateKey,
    question: question.trim().slice(0, 220),
    updatedByUid: adminUid,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCampfireQuestion(dateKey: string): Promise<void> {
  await deleteDoc(doc(db, 'campfireQuestions', dateKey));
}

export function loadGuestCampfireAnswers(dateKey: string): CampfireAnswerRecord[] {
  const all = readJson<Record<string, CampfireAnswerRecord[]>>(LOCAL_KEYS.CAMPFIRE_ANSWERS, {});
  return all[dateKey] || [];
}

export function saveGuestCampfireAnswer(dateKey: string, answer: CampfireAnswerRecord): CampfireAnswerRecord[] {
  const all = readJson<Record<string, CampfireAnswerRecord[]>>(LOCAL_KEYS.CAMPFIRE_ANSWERS, {});
  const existing = (all[dateKey] || []).filter((a) => a.uid !== answer.uid);
  const next = [answer, ...existing];
  writeJson(LOCAL_KEYS.CAMPFIRE_ANSWERS, { ...all, [dateKey]: next });
  return next;
}

export function subscribeCampfireAnswers(
  dateKey: string,
  onChange: (answers: CampfireAnswerRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'campfire', dateKey, 'answers'),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CampfireAnswerRecord[] = [];
      snap.forEach((d) => {
        const data = d.data();
        const r = (data.reactions || {}) as Record<string, unknown>;
        list.push({
          uid: String(data.uid || d.id),
          authorName: String(data.authorName || 'Gezgin'),
          dateKey: String(data.dateKey || dateKey),
          text: String(data.text || ''),
          reactions: {
            tea: Math.max(0, Number(r.tea || 0)),
            leaf: Math.max(0, Number(r.leaf || 0)),
            fire: Math.max(0, Number(r.fire || 0)),
          },
          createdAtMs: tsToMs(data.createdAt),
        });
      });
      onChange(list);
    },
    (err) => onError?.(err)
  );
}

export async function submitCampfireAnswer(
  uid: string,
  authorName: string,
  dateKey: string,
  text: string
): Promise<void> {
  await setDoc(doc(db, 'campfire', dateKey, 'answers', uid), {
    uid,
    authorName: authorName.trim().slice(0, 40) || 'Gezgin',
    dateKey,
    text: text.trim().slice(0, 240),
    reactions: { tea: 0, leaf: 0, fire: 0 },
    createdAt: serverTimestamp(),
  });
}

export function getLocalCampfireReactions(
  dateKey: string,
  targetUid: string
): Record<CampfireReactionType, boolean> {
  const all = readJson<Record<string, Record<CampfireReactionType, boolean>>>(
    LOCAL_KEYS.CAMPFIRE_REACTIONS,
    {}
  );
  return all[`${dateKey}:${targetUid}`] || { tea: false, leaf: false, fire: false };
}

export function setLocalCampfireReaction(
  dateKey: string,
  targetUid: string,
  reaction: CampfireReactionType,
  active: boolean
): Record<CampfireReactionType, boolean> {
  const all = readJson<Record<string, Record<CampfireReactionType, boolean>>>(
    LOCAL_KEYS.CAMPFIRE_REACTIONS,
    {}
  );
  const key = `${dateKey}:${targetUid}`;
  const prev = all[key] || { tea: false, leaf: false, fire: false };
  const next = { ...prev, [reaction]: active };
  writeJson(LOCAL_KEYS.CAMPFIRE_REACTIONS, { ...all, [key]: next });
  return next;
}

export async function toggleCampfireReaction(
  dateKey: string,
  targetUid: string,
  reaction: CampfireReactionType,
  delta: 1 | -1
): Promise<void> {
  const ref = doc(db, 'campfire', dateKey, 'answers', targetUid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const raw = (snap.data().reactions || {}) as Record<string, unknown>;
    const current = {
      tea: Math.max(0, Math.round(Number(raw.tea || 0))),
      leaf: Math.max(0, Math.round(Number(raw.leaf || 0))),
      fire: Math.max(0, Math.round(Number(raw.fire || 0))),
    };
    const nextVal = Math.max(0, Math.min(100000, current[reaction] + delta));
    tx.update(ref, {
      reactions: {
        ...current,
        [reaction]: nextVal,
      },
    });
  });
}
