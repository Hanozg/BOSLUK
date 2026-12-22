import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  CHAT_BAN_LIMITS,
  COMMUNITY_TOPICS,
  GLOBAL_CHAT_CLEAR_INTERVAL_MS,
  sanitizeId,
  type ChatBanRecord,
  type CommunityMessageRecord,
  type CommunityPresenceRecord,
  type CommunityTopic,
  type FriendshipRecord,
  type FriendshipStatus,
  type PrivateMessageRecord,
} from '../types/bosluk';

const MESSAGES_COL = 'communityMessages';
const PRESENCE_COL = 'communityPresence';
const FRIENDSHIPS_COL = 'friendships';
const CHAT_BANS_COL = 'chatBans';

export const ONLINE_WINDOW_MS = 5 * 60 * 1000;

export interface GlobalChatWindowInfo {
  windowStartMs: number;
  nextClearAtMs: number;
  remainingMs: number;
  progress: number;
}

export function getGlobalChatWindow(
  nowMs = Date.now(),
  intervalMs = GLOBAL_CHAT_CLEAR_INTERVAL_MS
): GlobalChatWindowInfo {
  const safeInterval = Math.max(60_000, intervalMs);
  const windowStartMs = Math.floor(nowMs / safeInterval) * safeInterval;
  const nextClearAtMs = windowStartMs + safeInterval;
  const remainingMs = Math.max(0, nextClearAtMs - nowMs);
  const progress = Math.max(0, Math.min(1, remainingMs / safeInterval));
  return { windowStartMs, nextClearAtMs, remainingMs, progress };
}

export function formatCountdownMmSs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hh = Math.floor(totalSec / 3600);
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  if (hh > 0) {
    return `${String(hh).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function buildFriendshipPair(uidA: string, uidB: string): {
  pairId: string;
  users: [string, string];
} {
  const a = sanitizeId(uidA);
  const b = sanitizeId(uidB);
  const users: [string, string] = a < b ? [a, b] : [b, a];
  return {
    pairId: `${users[0]}__${users[1]}`,
    users,
  };
}

function toMillis(val: unknown): number {
  if (!val) return Date.now();
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

function normalizeTopic(raw: unknown): CommunityTopic {
  if (typeof raw === 'string' && (COMMUNITY_TOPICS as string[]).includes(raw)) {
    return raw as CommunityTopic;
  }
  return 'Genel';
}

function normalizeFriendshipStatus(raw: unknown): FriendshipStatus {
  if (raw === 'accepted' || raw === 'declined' || raw === 'blocked' || raw === 'pending') {
    return raw;
  }
  return 'pending';
}

// ==========================================
// GLOBAL COMMUNITY CHAT (10-MIN AUTO CLEAR)
// ==========================================

export function subscribeCommunityMessages(
  onMessages: (messages: CommunityMessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, MESSAGES_COL),
    orderBy('createdAt', 'desc'),
    limit(40)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: CommunityMessageRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            messageId: String(data.messageId || d.id),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Üye'),
            senderLevel: Math.max(1, Math.min(999, Number(data.senderLevel) || 1)),
            topic: normalizeTopic(data.topic),
            text: String(data.text || ''),
            createdAtMs: toMillis(data.createdAt),
          };
        })
        .reverse();
      onMessages(list);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      try {
        handleFirestoreError(error, OperationType.LIST, MESSAGES_COL);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

/**
 * Deletes global chat messages older than 10 minutes (bounded to 20 per sweep).
 * Security rules guarantee only messages older than 10m (or own/admin) can be deleted.
 */
export async function sweepExpiredGlobalMessages(
  cutoffMs = Date.now() - GLOBAL_CHAT_CLEAR_INTERVAL_MS - 3000
): Promise<number> {
  try {
    const q = query(
      collection(db, MESSAGES_COL),
      where('createdAt', '<', Timestamp.fromMillis(cutoffMs)),
      limit(20)
    );
    const snap = await getDocs(q);
    if (snap.empty) return 0;

    let deleted = 0;
    await Promise.all(
      snap.docs.map(async (d) => {
        try {
          await deleteDoc(doc(db, MESSAGES_COL, d.id));
          deleted += 1;
        } catch {
          // Ignore if already deleted by another client or clock skew < 10m
        }
      })
    );
    return deleted;
  } catch {
    return 0;
  }
}

export async function sendCommunityMessage(params: {
  senderUid: string;
  senderName: string;
  senderLevel: number;
  topic: CommunityTopic;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, BLUEPRINT_LIMITS.CHAT_MESSAGE_MAX);
  if (!cleanText) return;

  const cleanUid = sanitizeId(params.senderUid);
  const cleanName = (params.senderName.trim() || 'BOŞLUK Üyesi').slice(
    0,
    BLUEPRINT_LIMITS.USERNAME_MAX
  );
  const cleanLevel = Math.max(1, Math.min(999, Math.round(params.senderLevel || 1)));
  const safeTopic = normalizeTopic(params.topic);
  const rand = Math.random().toString(36).slice(2, 8);
  const messageId = sanitizeId(`msg_${Date.now()}_${rand}`);
  const path = `${MESSAGES_COL}/${messageId}`;

  try {
    await setDoc(doc(db, MESSAGES_COL, messageId), {
      messageId,
      senderUid: cleanUid,
      senderName: cleanName,
      senderLevel: cleanLevel,
      topic: safeTopic,
      text: cleanText,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCommunityMessage(messageId: string): Promise<void> {
  const safeId = sanitizeId(messageId);
  const path = `${MESSAGES_COL}/${safeId}`;
  try {
    await deleteDoc(doc(db, MESSAGES_COL, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// PRESENCE & MEMBER DIRECTORY
// ==========================================

export function subscribeCommunityPresence(
  onMembers: (members: CommunityPresenceRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, PRESENCE_COL),
    orderBy('lastSeenAt', 'desc'),
    limit(50)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: CommunityPresenceRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          username: String(data.username || 'Üye'),
          level: Math.max(1, Math.min(999, Number(data.level) || 1)),
          isOnline: Boolean(data.isOnline),
          lastSeenAtMs: toMillis(data.lastSeenAt),
        };
      });
      onMembers(list);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      try {
        handleFirestoreError(error, OperationType.LIST, PRESENCE_COL);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function updateCommunityPresence(params: {
  uid: string;
  username: string;
  level: number;
  isOnline: boolean;
}): Promise<void> {
  const safeUid = sanitizeId(params.uid);
  const cleanName = (params.username.trim() || 'BOŞLUK Üyesi').slice(
    0,
    BLUEPRINT_LIMITS.USERNAME_MAX
  );
  const cleanLevel = Math.max(1, Math.min(999, Math.round(params.level || 1)));
  const path = `${PRESENCE_COL}/${safeUid}`;

  try {
    await setDoc(doc(db, PRESENCE_COL, safeUid), {
      uid: safeUid,
      username: cleanName,
      level: cleanLevel,
      isOnline: params.isOnline,
      lastSeenAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Topluluk çevrimiçi durumu güncellenemedi:', path, error);
  }
}

// ==========================================
// FRIENDSHIPS, PM REQUESTS & 1-ON-1 DMS
// ==========================================

export function subscribeFriendships(
  myUid: string,
  onFriendships: (items: FriendshipRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const safeUid = sanitizeId(myUid);
  const q = query(
    collection(db, FRIENDSHIPS_COL),
    where('users', 'array-contains', safeUid),
    limit(60)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: FriendshipRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          const rawUsers = Array.isArray(data.users) ? data.users : ['', ''];
          return {
            pairId: String(data.pairId || d.id),
            users: [String(rawUsers[0] || ''), String(rawUsers[1] || '')] as [string, string],
            requesterUid: String(data.requesterUid || ''),
            requesterName: String(data.requesterName || 'Üye'),
            requesterLevel: Math.max(1, Math.min(999, Number(data.requesterLevel) || 1)),
            recipientUid: String(data.recipientUid || ''),
            recipientName: String(data.recipientName || 'Üye'),
            recipientLevel: Math.max(1, Math.min(999, Number(data.recipientLevel) || 1)),
            status: normalizeFriendshipStatus(data.status),
            lastMessageText: String(data.lastMessageText || ''),
            lastMessageSenderUid: String(data.lastMessageSenderUid || ''),
            lastMessageAtMs: toMillis(data.lastMessageAt),
            createdAtMs: toMillis(data.createdAt),
            updatedAtMs: toMillis(data.updatedAt),
          };
        })
        .sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
      onFriendships(items);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      try {
        handleFirestoreError(error, OperationType.LIST, FRIENDSHIPS_COL);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function sendFriendRequest(params: {
  me: { uid: string; username: string; level: number };
  target: { uid: string; username: string; level: number };
}): Promise<'sent' | 'resent' | 'already_friends' | 'already_pending' | 'blocked'> {
  const myUid = sanitizeId(params.me.uid);
  const targetUid = sanitizeId(params.target.uid);
  if (myUid === targetUid) {
    throw new Error('Kendine arkadaşlık isteği gönderemezsin.');
  }

  const { pairId, users } = buildFriendshipPair(myUid, targetUid);
  const ref = doc(db, FRIENDSHIPS_COL, pairId);
  const path = `${FRIENDSHIPS_COL}/${pairId}`;

  const reqName = (params.me.username.trim() || 'Üye').slice(0, BLUEPRINT_LIMITS.USERNAME_MAX);
  const reqLevel = Math.max(1, Math.min(999, Math.round(params.me.level || 1)));
  const recName = (params.target.username.trim() || 'Üye').slice(0, BLUEPRINT_LIMITS.USERNAME_MAX);
  const recLevel = Math.max(1, Math.min(999, Math.round(params.target.level || 1)));

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existingData = snap.data();
      const status = normalizeFriendshipStatus(existingData.status);
      if (status === 'accepted') return 'already_friends';
      if (status === 'pending') return 'already_pending';
      if (status === 'blocked') return 'blocked';

      // Status is 'declined' — allow re-sending a fresh request
      await updateDoc(ref, {
        status: 'pending',
        requesterUid: myUid,
        requesterName: reqName,
        requesterLevel: reqLevel,
        recipientUid: targetUid,
        recipientName: recName,
        recipientLevel: recLevel,
        updatedAt: serverTimestamp(),
      });
      return 'resent';
    }

    await setDoc(ref, {
      pairId,
      users,
      requesterUid: myUid,
      requesterName: reqName,
      requesterLevel: reqLevel,
      recipientUid: targetUid,
      recipientName: recName,
      recipientLevel: recLevel,
      status: 'pending',
      lastMessageText: '',
      lastMessageSenderUid: '',
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return 'sent';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function respondToFriendRequest(
  pairId: string,
  status: 'accepted' | 'declined' | 'blocked'
): Promise<void> {
  const safePair = sanitizeId(pairId);
  const path = `${FRIENDSHIPS_COL}/${safePair}`;
  try {
    await updateDoc(doc(db, FRIENDSHIPS_COL, safePair), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeFriendship(pairId: string): Promise<void> {
  const safePair = sanitizeId(pairId);
  const path = `${FRIENDSHIPS_COL}/${safePair}`;
  try {
    await deleteDoc(doc(db, FRIENDSHIPS_COL, safePair));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribePrivateMessages(
  pairId: string,
  onMessages: (messages: PrivateMessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const safePair = sanitizeId(pairId);
  const subPath = `${FRIENDSHIPS_COL}/${safePair}/messages`;
  const q = query(
    collection(db, FRIENDSHIPS_COL, safePair, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(60)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: PrivateMessageRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            messageId: String(data.messageId || d.id),
            pairId: String(data.pairId || safePair),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Üye'),
            senderLevel: Math.max(1, Math.min(999, Number(data.senderLevel) || 1)),
            text: String(data.text || ''),
            createdAtMs: toMillis(data.createdAt),
          };
        })
        .reverse();
      onMessages(list);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      try {
        handleFirestoreError(error, OperationType.LIST, subPath);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function sendPrivateMessage(params: {
  pairId: string;
  senderUid: string;
  senderName: string;
  senderLevel: number;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, BLUEPRINT_LIMITS.PM_MESSAGE_MAX);
  if (!cleanText) return;

  const safePair = sanitizeId(params.pairId);
  const safeSender = sanitizeId(params.senderUid);
  const safeName = (params.senderName.trim() || 'Üye').slice(0, BLUEPRINT_LIMITS.USERNAME_MAX);
  const safeLevel = Math.max(1, Math.min(999, Math.round(params.senderLevel || 1)));
  const rand = Math.random().toString(36).slice(2, 8);
  const messageId = sanitizeId(`pm_${Date.now()}_${rand}`);
  const preview = cleanText.slice(0, BLUEPRINT_LIMITS.PM_PREVIEW_MAX);
  const msgPath = `${FRIENDSHIPS_COL}/${safePair}/messages/${messageId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, FRIENDSHIPS_COL, safePair, 'messages', messageId), {
      messageId,
      pairId: safePair,
      senderUid: safeSender,
      senderName: safeName,
      senderLevel: safeLevel,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, FRIENDSHIPS_COL, safePair), {
      lastMessageText: preview,
      lastMessageSenderUid: safeSender,
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, msgPath);
  }
}

export async function deletePrivateMessage(pairId: string, messageId: string): Promise<void> {
  const safePair = sanitizeId(pairId);
  const safeMsg = sanitizeId(messageId);
  const msgPath = `${FRIENDSHIPS_COL}/${safePair}/messages/${safeMsg}`;
  try {
    await deleteDoc(doc(db, FRIENDSHIPS_COL, safePair, 'messages', safeMsg));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, msgPath);
  }
}

// ==========================================
// MODERATION: CHAT BANS (/chatBans/{userId})
// ==========================================

export function isChatBanActive(ban: ChatBanRecord | null | undefined, nowMs = Date.now()): boolean {
  if (!ban) return false;
  if (ban.isPermanent) return true;
  return ban.expiresAtMs > nowMs;
}

export function formatBanRemaining(ban: ChatBanRecord, nowMs = Date.now()): string {
  if (ban.isPermanent) return 'Kalıcı';
  const diff = Math.max(0, ban.expiresAtMs - nowMs);
  if (diff <= 0) return 'Süresi doldu';
  const totalSec = Math.ceil(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days} gün ${hours} sa`;
  if (hours > 0) return `${hours} sa ${mins} dk`;
  if (mins > 0) return `${mins} dk ${String(secs).padStart(2, '0')} sn`;
  return `${secs} sn`;
}

function mapChatBanDoc(id: string, data: Record<string, unknown>): ChatBanRecord {
  return {
    uid: String(data.uid || id),
    username: String(data.username || 'Üye'),
    reason: String(data.reason || ''),
    bannedByUid: String(data.bannedByUid || ''),
    bannedByName: String(data.bannedByName || 'Yetkili'),
    isPermanent: Boolean(data.isPermanent),
    expiresAtMs: toMillis(data.expiresAt),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export function subscribeMyChatBan(
  uid: string,
  onBan: (ban: ChatBanRecord | null) => void
): Unsubscribe {
  const safeUid = sanitizeId(uid);
  return onSnapshot(
    doc(db, CHAT_BANS_COL, safeUid),
    (snap) => {
      if (!snap.exists()) {
        onBan(null);
        return;
      }
      onBan(mapChatBanDoc(snap.id, snap.data()));
    },
    () => {
      onBan(null);
    }
  );
}

export function subscribeAllChatBans(
  onBans: (bans: ChatBanRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, CHAT_BANS_COL), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapChatBanDoc(d.id, d.data()))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onBans(list);
    },
    (error) => {
      if (onError) onError(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export async function banChatUser(params: {
  targetUid: string;
  targetUsername: string;
  reason: string;
  actorUid: string;
  actorName: string;
  durationMs: number;
  isPermanent: boolean;
  existingCreatedAtMs?: number;
}): Promise<void> {
  const safeTarget = sanitizeId(params.targetUid.trim());
  const safeActor = sanitizeId(params.actorUid.trim());
  const cleanName = (params.targetUsername.trim() || 'Üye').slice(0, CHAT_BAN_LIMITS.USERNAME_MAX);
  const cleanActorName = (params.actorName.trim() || 'Yetkili').slice(0, CHAT_BAN_LIMITS.USERNAME_MAX);
  const cleanReason = params.reason.trim().slice(0, CHAT_BAN_LIMITS.REASON_MAX);
  const path = `${CHAT_BANS_COL}/${safeTarget}`;

  const expiresDate = params.isPermanent
    ? new Date('2099-12-31T23:59:59.000Z')
    : new Date(Date.now() + Math.max(60_000, params.durationMs));

  try {
    const ref = doc(db, CHAT_BANS_COL, safeTarget);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        uid: safeTarget,
        username: cleanName,
        reason: cleanReason,
        bannedByUid: safeActor,
        bannedByName: cleanActorName,
        isPermanent: params.isPermanent,
        expiresAt: Timestamp.fromDate(expiresDate),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: safeTarget,
        username: cleanName,
        reason: cleanReason,
        bannedByUid: safeActor,
        bannedByName: cleanActorName,
        isPermanent: params.isPermanent,
        expiresAt: Timestamp.fromDate(expiresDate),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function unbanChatUser(targetUid: string): Promise<void> {
  const safeTarget = sanitizeId(targetUid.trim());
  const path = `${CHAT_BANS_COL}/${safeTarget}`;
  try {
    await deleteDoc(doc(db, CHAT_BANS_COL, safeTarget));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

