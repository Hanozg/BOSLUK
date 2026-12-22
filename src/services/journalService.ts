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
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  JOURNAL_LIMITS,
  sanitizeId,
  type JournalEntryRecord,
  type JournalMood,
  type JournalWritingMode,
} from '../types/bosluk';

const GUEST_JOURNAL_KEY = 'bosluk_guest_journal_v1';
const WRITING_MODE_PREF_KEY = 'bosluk_journal_writing_mode_v1';

const TR_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const TR_MONTHS_SHORT = [
  'OCA',
  'ŞUB',
  'MAR',
  'NİS',
  'MAY',
  'HAZ',
  'TEM',
  'AĞU',
  'EYL',
  'EKİ',
  'KAS',
  'ARA',
];

const TR_DAYS_FULL = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
];

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateKey(): string {
  return formatDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  if (!JOURNAL_LIMITS.DATE_KEY_PATTERN.test(dateKey)) {
    return new Date();
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatTurkishMonthYear(year: number, monthIndex: number): string {
  return `${TR_MONTHS[monthIndex] || ''} ${year}`;
}

export function formatTurkishDateStamp(dateKey: string): {
  day: string;
  monthShort: string;
  monthFull: string;
  year: string;
  weekday: string;
  fullLine: string;
} {
  const dt = parseDateKey(dateKey);
  const day = String(dt.getDate());
  const monthIdx = dt.getMonth();
  const monthShort = TR_MONTHS_SHORT[monthIdx] || 'OCA';
  const monthFull = TR_MONTHS[monthIdx] || 'Ocak';
  const year = String(dt.getFullYear());
  const weekday = TR_DAYS_FULL[dt.getDay()] || '';
  return {
    day,
    monthShort,
    monthFull,
    year,
    weekday,
    fullLine: `${day} ${monthFull} ${year} · ${weekday}`,
  };
}

export function loadSavedWritingMode(): JournalWritingMode {
  try {
    const val = localStorage.getItem(WRITING_MODE_PREF_KEY);
    if (val === 'handwritten' || val === 'plain') return val;
  } catch {
    // Ignore storage errors
  }
  return 'handwritten';
}

export function saveWritingModePref(mode: JournalWritingMode): void {
  try {
    localStorage.setItem(WRITING_MODE_PREF_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

function normalizeMood(val: unknown): JournalMood {
  if (
    val === 'mutlu' ||
    val === 'sakin' ||
    val === 'dusunce' ||
    val === 'ilham' ||
    val === 'yorgun'
  ) {
    return val;
  }
  return '';
}

function normalizeMode(val: unknown): JournalWritingMode {
  return val === 'plain' ? 'plain' : 'handwritten';
}

// ==========================================
// Guest localStorage Persistence
// ==========================================
export function loadGuestJournalEntries(): Record<string, JournalEntryRecord> {
  try {
    const raw = localStorage.getItem(GUEST_JOURNAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<JournalEntryRecord>>;
    const safe: Record<string, JournalEntryRecord> = {};
    for (const [k, v] of Object.entries(parsed || {})) {
      if (!JOURNAL_LIMITS.DATE_KEY_PATTERN.test(k) || !v) continue;
      safe[k] = {
        ownerId: 'guest_user',
        dateKey: k,
        title: String(v.title || '').slice(0, JOURNAL_LIMITS.TITLE_MAX),
        content: String(v.content || '').slice(0, JOURNAL_LIMITS.CONTENT_MAX),
        mood: normalizeMood(v.mood),
        writingMode: normalizeMode(v.writingMode),
        createdAtMs: typeof v.createdAtMs === 'number' ? v.createdAtMs : Date.now(),
        updatedAtMs: typeof v.updatedAtMs === 'number' ? v.updatedAtMs : Date.now(),
      };
    }
    return safe;
  } catch {
    return {};
  }
}

export function saveGuestJournalEntries(entries: Record<string, JournalEntryRecord>): void {
  try {
    localStorage.setItem(GUEST_JOURNAL_KEY, JSON.stringify(entries));
  } catch {
    // Ignore quota errors
  }
}

// ==========================================
// Firestore Owner-Only Journal Persistence
// ==========================================
function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'seconds' in val && typeof (val as { seconds: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return Date.now();
}

export async function loadFirestoreJournalEntries(
  uid: string
): Promise<Record<string, JournalEntryRecord>> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/journalEntries`;
  try {
    // Match Firestore security rule (resource.data.ownerId == request.auth.uid) without requiring a composite index
    const q = query(collection(db, path), where('ownerId', '==', safeUid), limit(365));
    const snap = await getDocs(q);
    const out: Record<string, JournalEntryRecord> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const dateKey = String(data.dateKey || docSnap.id);
      if (!JOURNAL_LIMITS.DATE_KEY_PATTERN.test(dateKey)) return;
      out[dateKey] = {
        ownerId: String(data.ownerId || safeUid),
        dateKey,
        title: String(data.title || '').slice(0, JOURNAL_LIMITS.TITLE_MAX),
        content: String(data.content || '').slice(0, JOURNAL_LIMITS.CONTENT_MAX),
        mood: normalizeMood(data.mood),
        writingMode: normalizeMode(data.writingMode),
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      };
    });
    return out;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveFirestoreJournalEntry(
  uid: string,
  payload: {
    dateKey: string;
    title: string;
    content: string;
    mood: JournalMood;
    writingMode: JournalWritingMode;
  },
  isExisting: boolean
): Promise<void> {
  const safeUid = sanitizeId(uid);
  if (!JOURNAL_LIMITS.DATE_KEY_PATTERN.test(payload.dateKey)) {
    throw new Error('Geçersiz tarih formatı.');
  }
  const path = `users/${safeUid}/journalEntries/${payload.dateKey}`;
  const docRef = doc(db, 'users', safeUid, 'journalEntries', payload.dateKey);

  const cleanTitle = payload.title.slice(0, JOURNAL_LIMITS.TITLE_MAX);
  const cleanContent = payload.content.slice(0, JOURNAL_LIMITS.CONTENT_MAX);
  const cleanMood = normalizeMood(payload.mood);
  const cleanMode = normalizeMode(payload.writingMode);

  const writeUpdate = () =>
    updateDoc(docRef, {
      ownerId: safeUid,
      dateKey: payload.dateKey,
      title: cleanTitle,
      content: cleanContent,
      mood: cleanMood,
      writingMode: cleanMode,
      updatedAt: serverTimestamp(),
    });

  const writeCreate = () =>
    setDoc(docRef, {
      ownerId: safeUid,
      dateKey: payload.dateKey,
      title: cleanTitle,
      content: cleanContent,
      mood: cleanMood,
      writingMode: cleanMode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

  try {
    if (isExisting) {
      await writeUpdate();
    } else {
      await writeCreate();
    }
  } catch (err) {
    // Reconcile rare local/server existence mismatch (e.g. saved in another tab or before initial load)
    const code = (err as { code?: string } | null)?.code;
    if (code === 'not-found' || code === 'permission-denied') {
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          await writeUpdate();
        } else {
          await writeCreate();
        }
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    }
    handleFirestoreError(err, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteFirestoreJournalEntry(uid: string, dateKey: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  if (!JOURNAL_LIMITS.DATE_KEY_PATTERN.test(dateKey)) return;
  const path = `users/${safeUid}/journalEntries/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'journalEntries', dateKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
