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
  FORUM_CATEGORIES,
  FORUM_LIMITS,
  sanitizeId,
  type ForumCategory,
  type ForumReplyRecord,
  type ForumTopicRecord,
} from '../types/bosluk';

const FORUM_XP_DATE_KEY = 'bosluk_forum_xp_date_v1';

function tsToMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function parseCategory(raw: unknown): ForumCategory {
  const s = String(raw || '');
  return FORUM_CATEGORIES.includes(s as ForumCategory)
    ? (s as ForumCategory)
    : 'Serbest Sohbet';
}

export function canClaimForumDailyXp(uid: string, dateKey: string): boolean {
  try {
    const raw = window.localStorage.getItem(`${FORUM_XP_DATE_KEY}_${uid}`);
    return raw !== dateKey;
  } catch {
    return true;
  }
}

export function markForumDailyXpClaimed(uid: string, dateKey: string): void {
  try {
    window.localStorage.setItem(`${FORUM_XP_DATE_KEY}_${uid}`, dateKey);
  } catch {
    // ignore storage restrictions
  }
}

export function subscribeForumTopics(
  onChange: (topics: ForumTopicRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'forumTopics'),
    orderBy('lastReplyAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ForumTopicRecord[] = [];
      snap.forEach((d) => {
        const data = d.data();
        items.push({
          topicId: d.id,
          title: String(data.title || ''),
          category: parseCategory(data.category),
          body: String(data.body || ''),
          authorId: String(data.authorId || ''),
          authorName: String(data.authorName || 'Gezgin'),
          authorLevel: Math.max(1, Number(data.authorLevel || 1)),
          authorTreeLabel: String(data.authorTreeLabel || ''),
          isPinned: Boolean(data.isPinned),
          isLocked: Boolean(data.isLocked),
          replyCount: Math.max(0, Number(data.replyCount || 0)),
          thanksCount: Math.max(0, Number(data.thanksCount || 0)),
          thankedBy: Array.isArray(data.thankedBy) ? data.thankedBy.map(String) : [],
          lastReplyAtMs: tsToMs(data.lastReplyAt) || tsToMs(data.createdAt),
          lastReplyBy: String(data.lastReplyBy || ''),
          createdAtMs: tsToMs(data.createdAt),
        });
      });
      items.sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return (b.lastReplyAtMs || b.createdAtMs) - (a.lastReplyAtMs || a.createdAtMs);
      });
      onChange(items);
    },
    (err) => onError?.(err)
  );
}

export function subscribeForumReplies(
  topicId: string,
  onChange: (replies: ForumReplyRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const safeTopicId = sanitizeId(topicId);
  const q = query(
    collection(db, 'forumTopics', safeTopicId, 'replies'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ForumReplyRecord[] = [];
      snap.forEach((d) => {
        const data = d.data();
        items.push({
          replyId: d.id,
          body: String(data.body || ''),
          authorId: String(data.authorId || ''),
          authorName: String(data.authorName || 'Gezgin'),
          authorLevel: Math.max(1, Number(data.authorLevel || 1)),
          authorTreeLabel: String(data.authorTreeLabel || ''),
          thanksCount: Math.max(0, Number(data.thanksCount || 0)),
          thankedBy: Array.isArray(data.thankedBy) ? data.thankedBy.map(String) : [],
          createdAtMs: tsToMs(data.createdAt),
        });
      });
      onChange(items);
    },
    (err) => onError?.(err)
  );
}

export async function createForumTopic(params: {
  title: string;
  category: ForumCategory;
  body: string;
  authorId: string;
  authorName: string;
  authorLevel: number;
  authorTreeLabel: string;
}): Promise<string> {
  const topicId = sanitizeId(`ft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const cleanTitle = params.title.trim().slice(0, FORUM_LIMITS.TITLE_MAX);
  const cleanBody = params.body.trim().slice(0, FORUM_LIMITS.BODY_MAX);
  const cleanAuthor = params.authorName.trim().slice(0, FORUM_LIMITS.AUTHOR_NAME_MAX) || 'Gezgin';
  const cleanTree = params.authorTreeLabel.trim().slice(0, FORUM_LIMITS.TREE_LABEL_MAX);

  await setDoc(doc(db, 'forumTopics', topicId), {
    title: cleanTitle,
    category: params.category,
    body: cleanBody,
    authorId: params.authorId,
    authorName: cleanAuthor,
    authorLevel: Math.max(1, Math.min(999, Math.round(params.authorLevel))),
    authorTreeLabel: cleanTree,
    isPinned: false,
    isLocked: false,
    replyCount: 0,
    thanksCount: 0,
    thankedBy: [],
    lastReplyAt: serverTimestamp(),
    lastReplyBy: '',
    createdAt: serverTimestamp(),
  });

  return topicId;
}

export async function createForumReply(params: {
  topicId: string;
  body: string;
  authorId: string;
  authorName: string;
  authorLevel: number;
  authorTreeLabel: string;
}): Promise<string> {
  const safeTopicId = sanitizeId(params.topicId);
  const replyId = sanitizeId(`fr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const cleanBody = params.body.trim().slice(0, FORUM_LIMITS.REPLY_MAX);
  const cleanAuthor = params.authorName.trim().slice(0, FORUM_LIMITS.AUTHOR_NAME_MAX) || 'Gezgin';
  const cleanTree = params.authorTreeLabel.trim().slice(0, FORUM_LIMITS.TREE_LABEL_MAX);

  const topicRef = doc(db, 'forumTopics', safeTopicId);
  const replyRef = doc(db, 'forumTopics', safeTopicId, 'replies', replyId);

  await runTransaction(db, async (tx) => {
    const topicSnap = await tx.get(topicRef);
    if (!topicSnap.exists()) {
      throw new Error('Konu bulunamadı.');
    }
    const topicData = topicSnap.data();
    if (topicData.isLocked) {
      throw new Error('Bu konu kilitli, yeni yanıt yazılamıyor.');
    }
    const nextReplyCount = Math.max(0, Number(topicData.replyCount || 0)) + 1;

    tx.set(replyRef, {
      body: cleanBody,
      authorId: params.authorId,
      authorName: cleanAuthor,
      authorLevel: Math.max(1, Math.min(999, Math.round(params.authorLevel))),
      authorTreeLabel: cleanTree,
      thanksCount: 0,
      thankedBy: [],
      createdAt: serverTimestamp(),
    });

    tx.update(topicRef, {
      replyCount: nextReplyCount,
      lastReplyAt: serverTimestamp(),
      lastReplyBy: cleanAuthor,
    });
  });

  return replyId;
}

export async function thankForumTopic(topicId: string, uid: string): Promise<boolean> {
  const topicRef = doc(db, 'forumTopics', sanitizeId(topicId));
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(topicRef);
    if (!snap.exists()) return false;
    const data = snap.data();
    const thankedBy: string[] = Array.isArray(data.thankedBy) ? data.thankedBy.map(String) : [];
    if (thankedBy.includes(uid) || thankedBy.length >= FORUM_LIMITS.THANKED_BY_MAX) {
      return false;
    }
    tx.update(topicRef, {
      thankedBy: [...thankedBy, uid],
      thanksCount: Math.max(0, Number(data.thanksCount || 0)) + 1,
    });
    return true;
  });
}

export async function thankForumReply(
  topicId: string,
  replyId: string,
  uid: string
): Promise<boolean> {
  const replyRef = doc(db, 'forumTopics', sanitizeId(topicId), 'replies', sanitizeId(replyId));
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(replyRef);
    if (!snap.exists()) return false;
    const data = snap.data();
    const thankedBy: string[] = Array.isArray(data.thankedBy) ? data.thankedBy.map(String) : [];
    if (thankedBy.includes(uid) || thankedBy.length >= FORUM_LIMITS.THANKED_BY_MAX) {
      return false;
    }
    tx.update(replyRef, {
      thankedBy: [...thankedBy, uid],
      thanksCount: Math.max(0, Number(data.thanksCount || 0)) + 1,
    });
    return true;
  });
}

export async function toggleForumTopicPin(topicId: string, nextPinned: boolean): Promise<void> {
  await updateDoc(doc(db, 'forumTopics', sanitizeId(topicId)), {
    isPinned: nextPinned,
  });
}

export async function toggleForumTopicLock(topicId: string, nextLocked: boolean): Promise<void> {
  await updateDoc(doc(db, 'forumTopics', sanitizeId(topicId)), {
    isLocked: nextLocked,
  });
}

export async function deleteForumReply(topicId: string, replyId: string): Promise<void> {
  const safeTopicId = sanitizeId(topicId);
  const topicRef = doc(db, 'forumTopics', safeTopicId);
  const replyRef = doc(db, 'forumTopics', safeTopicId, 'replies', sanitizeId(replyId));

  await runTransaction(db, async (tx) => {
    const topicSnap = await tx.get(topicRef);
    tx.delete(replyRef);
    if (topicSnap.exists()) {
      const nextCount = Math.max(0, Number(topicSnap.data().replyCount || 0) - 1);
      tx.update(topicRef, { replyCount: nextCount });
    }
  });
}

export async function deleteForumTopic(topicId: string): Promise<void> {
  await deleteDoc(doc(db, 'forumTopics', sanitizeId(topicId)));
}
