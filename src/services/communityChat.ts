import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  COMMUNITY_TOPICS,
  sanitizeId,
  type CommunityMessageRecord,
  type CommunityPresenceRecord,
  type CommunityTopic,
} from '../types/bosluk';

const MESSAGES_COL = 'communityMessages';
const PRESENCE_COL = 'communityPresence';
export const ONLINE_WINDOW_MS = 5 * 60 * 1000;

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

export function subscribeCommunityPresence(
  onMembers: (members: CommunityPresenceRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, PRESENCE_COL),
    orderBy('lastSeenAt', 'desc'),
    limit(30)
  );

  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const list: CommunityPresenceRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            username: String(data.username || 'Üye'),
            level: Math.max(1, Math.min(999, Number(data.level) || 1)),
            isOnline: Boolean(data.isOnline),
            lastSeenAtMs: toMillis(data.lastSeenAt),
          };
        })
        .filter((m) => m.isOnline && now - m.lastSeenAtMs <= ONLINE_WINDOW_MS);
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
    // Presence heartbeat failures shouldn't crash the app UI
    console.warn('Topluluk çevrimiçi durumu güncellenemedi:', path, error);
  }
}
