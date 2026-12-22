import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  sanitizeId,
  type ActivityCard,
  type CategoryName,
  type ContentSubmissionRecord,
  type DurationFilter,
  type SubmissionStatus,
  type SubmissionType,
} from '../types/bosluk';

const SUBMISSIONS_COL = 'contentSubmissions';

const VALID_CATEGORIES: CategoryName[] = [
  'Kitap',
  'Film',
  'Dizi',
  'Satranç',
  'Yemek',
  'Spor',
  'Sudoku',
  'Örgü',
  'Anime & Manga',
  'Müzik',
];

const VALID_DURATIONS: Exclude<DurationFilter, 'Fark Etmez'>[] = [
  '15-30 Dakika',
  '30-45 Dakika',
  '1-2 Saat',
  'Tüm Gün!',
];

function toMillis(val: unknown): number {
  if (!val) return Date.now();
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

function normalizeCategory(raw: unknown): CategoryName {
  if (typeof raw === 'string' && (VALID_CATEGORIES as string[]).includes(raw)) {
    return raw as CategoryName;
  }
  return 'Kitap';
}

function normalizeDuration(raw: unknown): Exclude<DurationFilter, 'Fark Etmez'> {
  if (typeof raw === 'string' && (VALID_DURATIONS as string[]).includes(raw)) {
    return raw as Exclude<DurationFilter, 'Fark Etmez'>;
  }
  return '30-45 Dakika';
}

function normalizeSubmissionType(raw: unknown): SubmissionType {
  if (raw === 'own_work' || raw === 'special_request' || raw === 'hidden_gem') {
    return raw;
  }
  return 'hidden_gem';
}

function normalizeSubmissionStatus(raw: unknown): SubmissionStatus {
  if (raw === 'approved' || raw === 'rejected' || raw === 'pending') {
    return raw;
  }
  return 'pending';
}

function sanitizeOptionalHttpsUrl(raw: string, maxLen: number): string {
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (/^https:\/\/[^\s]+$/i.test(trimmed)) return trimmed;
  return '';
}

function mapDoc(id: string, data: Record<string, unknown>): ContentSubmissionRecord {
  return {
    submissionId: String(data.submissionId || id),
    submitterUid: String(data.submitterUid || ''),
    submitterName: String(data.submitterName || 'Üye'),
    category: normalizeCategory(data.category),
    subCategory: String(data.subCategory || 'Genel'),
    submissionType: normalizeSubmissionType(data.submissionType),
    title: String(data.title || 'İsimsiz Öneri'),
    creatorName: String(data.creatorName || ''),
    duration: normalizeDuration(data.duration),
    summary: String(data.summary || ''),
    backSummary: String(data.backSummary || ''),
    poster: String(data.poster || ''),
    externalUrl: String(data.externalUrl || ''),
    status: normalizeSubmissionStatus(data.status),
    reviewNote: String(data.reviewNote || ''),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export function submissionToActivityCard(sub: ContentSubmissionRecord): ActivityCard {
  const typeLabel =
    sub.submissionType === 'own_work'
      ? 'Kendi Eseri'
      : sub.submissionType === 'special_request'
      ? 'Özel İstek'
      : 'Bilinmeyen Başyapıt';

  const displayTitle = sub.creatorName
    ? `${sub.title} — ${sub.creatorName}`
    : sub.title;

  return {
    id: sanitizeId(`com_${sub.submissionId}`),
    category: sub.category,
    subCategory: sub.subCategory,
    title: displayTitle,
    duration: sub.duration,
    summary: sub.summary,
    backSummary: sub.backSummary,
    poster: sub.poster || undefined,
    posterFit:
      sub.category === 'Kitap' ||
      sub.category === 'Film' ||
      sub.category === 'Dizi' ||
      sub.category === 'Anime & Manga' ||
      sub.category === 'Müzik'
        ? 'poster'
        : 'cover',
    externalUrl: sub.externalUrl || undefined,
    creatorName: sub.creatorName || undefined,
    contributorName: sub.submitterName,
    submissionKind: sub.submissionType,
    metaNote: `${typeLabel} · ${sub.submitterName}`,
    webSourceLabel: typeLabel,
    source: 'community',
  };
}

export function subscribeApprovedSubmissions(
  onItems: (items: ContentSubmissionRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, SUBMISSIONS_COL),
    where('status', '==', 'approved'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onItems(items);
    },
    (error) => {
      console.warn('Onaylı topluluk içerikleri yüklenemedi:', error);
    }
  );
}

export function subscribeMySubmissions(
  uid: string,
  onItems: (items: ContentSubmissionRecord[]) => void
): Unsubscribe {
  const safeUid = sanitizeId(uid);
  const q = query(
    collection(db, SUBMISSIONS_COL),
    where('submitterUid', '==', safeUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onItems(items);
    },
    (error) => {
      console.warn('Kendi isteklerin yüklenemedi:', error);
    }
  );
}

export function subscribeModerationSubmissions(
  onItems: (items: ContentSubmissionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, SUBMISSIONS_COL), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => {
          if (a.status !== b.status) {
            if (a.status === 'pending') return -1;
            if (b.status === 'pending') return 1;
          }
          return b.createdAtMs - a.createdAtMs;
        });
      onItems(items);
    },
    (error) => {
      if (onError) onError(error instanceof Error ? error : new Error(String(error)));
      try {
        handleFirestoreError(error, OperationType.LIST, SUBMISSIONS_COL);
      } catch {
        // Logged
      }
    }
  );
}

export async function submitContentProposal(params: {
  submitterUid: string;
  submitterName: string;
  category: CategoryName;
  subCategory: string;
  submissionType: SubmissionType;
  title: string;
  creatorName: string;
  duration: Exclude<DurationFilter, 'Fark Etmez'>;
  summary: string;
  backSummary: string;
  poster: string;
  externalUrl: string;
}): Promise<void> {
  const title = params.title.trim().slice(0, BLUEPRINT_LIMITS.SUBMISSION_TITLE_MAX);
  const summary = params.summary.trim().slice(0, BLUEPRINT_LIMITS.SUBMISSION_SUMMARY_MAX);
  const backSummary = params.backSummary.trim().slice(0, BLUEPRINT_LIMITS.SUBMISSION_BACK_MAX);
  if (!title || !summary || !backSummary) {
    throw new Error('Başlık, kısa özet ve detaylı açıklama zorunludur.');
  }

  const rawPoster = params.poster.trim();
  if (rawPoster && !/^https:\/\/[^\s]+$/i.test(rawPoster)) {
    throw new Error('Kapak görseli bağlantısı https:// ile başlamalıdır.');
  }
  const rawLink = params.externalUrl.trim();
  if (rawLink && !/^https:\/\/[^\s]+$/i.test(rawLink)) {
    throw new Error('Dış kaynak bağlantısı https:// ile başlamalıdır.');
  }

  const rand = Math.random().toString(36).slice(2, 8);
  const submissionId = sanitizeId(`sub_${Date.now()}_${rand}`);
  const path = `${SUBMISSIONS_COL}/${submissionId}`;

  try {
    await setDoc(doc(db, SUBMISSIONS_COL, submissionId), {
      submissionId,
      submitterUid: sanitizeId(params.submitterUid),
      submitterName: (params.submitterName.trim() || 'Üye').slice(
        0,
        BLUEPRINT_LIMITS.USERNAME_MAX
      ),
      category: normalizeCategory(params.category),
      subCategory: (params.subCategory.trim() || 'Genel').slice(
        0,
        BLUEPRINT_LIMITS.SUBCATEGORY_MAX
      ),
      submissionType: normalizeSubmissionType(params.submissionType),
      title,
      creatorName: params.creatorName.trim().slice(0, BLUEPRINT_LIMITS.SUBMISSION_CREATOR_MAX),
      duration: normalizeDuration(params.duration),
      summary,
      backSummary,
      poster: sanitizeOptionalHttpsUrl(rawPoster, BLUEPRINT_LIMITS.POSTER_MAX),
      externalUrl: sanitizeOptionalHttpsUrl(rawLink, BLUEPRINT_LIMITS.SUBMISSION_LINK_MAX),
      status: 'pending',
      reviewNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reviewContentSubmission(params: {
  submissionId: string;
  status: SubmissionStatus;
  reviewNote: string;
  title?: string;
  summary?: string;
  backSummary?: string;
}): Promise<void> {
  const safeId = sanitizeId(params.submissionId);
  const path = `${SUBMISSIONS_COL}/${safeId}`;
  const patch: Record<string, unknown> = {
    status: normalizeSubmissionStatus(params.status),
    reviewNote: params.reviewNote.trim().slice(0, BLUEPRINT_LIMITS.SUBMISSION_REVIEW_NOTE_MAX),
    updatedAt: serverTimestamp(),
  };
  if (typeof params.title === 'string' && params.title.trim()) {
    patch.title = params.title.trim().slice(0, BLUEPRINT_LIMITS.SUBMISSION_TITLE_MAX);
  }
  if (typeof params.summary === 'string' && params.summary.trim()) {
    patch.summary = params.summary.trim().slice(0, BLUEPRINT_LIMITS.SUBMISSION_SUMMARY_MAX);
  }
  if (typeof params.backSummary === 'string' && params.backSummary.trim()) {
    patch.backSummary = params.backSummary.trim().slice(0, BLUEPRINT_LIMITS.SUBMISSION_BACK_MAX);
  }

  try {
    await updateDoc(doc(db, SUBMISSIONS_COL, safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContentSubmission(submissionId: string): Promise<void> {
  const safeId = sanitizeId(submissionId);
  const path = `${SUBMISSIONS_COL}/${safeId}`;
  try {
    await deleteDoc(doc(db, SUBMISSIONS_COL, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
