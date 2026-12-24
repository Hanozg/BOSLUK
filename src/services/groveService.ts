import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  GROVE_TARGET_DAYS,
  GROVE_TARGET_XP,
  GROVE_WATER_BASE_XP,
  computeDaysBetweenIso,
  getDaysSincePlanted,
  getGroveProgressPercent,
  getGroveStage,
  getTreeXpMultiplier,
  isTreeResting,
} from '../data/groveCatalog';
import {
  GROVE_LIMITS,
  sanitizeId,
  type GroveLogEntry,
  type GrovePublicRecord,
  type GroveSpeciesId,
  type GroveStatus,
  type GroveTreeData,
  type GroveXpSource,
  type TemaClaimStatus,
} from '../types/bosluk';
import { getTodayIso } from '../utils/date';

const GUEST_GROVE_KEY = 'bosluk_guest_grove_tree_v1';
const GROVE_PUBLIC_COL = collection(db, 'grovePublic');

function toMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return 0;
}

function normalizeSpecies(raw: unknown): GroveSpeciesId {
  if (raw === 'zeytin' || raw === 'mese' || raw === 'cinar' || raw === 'badem' || raw === 'ihlamur') {
    return raw;
  }
  return 'zeytin';
}

function normalizeClaimStatus(raw: unknown): TemaClaimStatus {
  if (raw === 'pending' || raw === 'donated') return raw;
  return 'none';
}

function normalizeLogs(raw: unknown): GroveLogEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, GROVE_LIMITS.LOGS_MAX)
    .map((item) => ({
      date: typeof item.date === 'string' ? item.date.slice(0, 32) : getTodayIso(),
      source: typeof item.source === 'string' ? item.source.slice(0, 32) : 'water',
      xp: typeof item.xp === 'number' && Number.isFinite(item.xp) ? Math.max(0, Math.min(500, Math.round(item.xp))) : 0,
      message: typeof item.message === 'string' ? item.message.slice(0, GROVE_LIMITS.LOG_MESSAGE_MAX) : '',
    }));
}

function treeDocRef(uid: string) {
  return doc(db, 'users', sanitizeId(uid), 'grove', 'tree');
}

function publicDocRef(uid: string) {
  return doc(db, 'grovePublic', sanitizeId(uid));
}

export function loadGuestGroveTree(): GroveTreeData | null {
  try {
    const raw = localStorage.getItem(GUEST_GROVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<GroveTreeData>;
    if (!d || typeof d !== 'object' || !d.speciesId) return null;
    const totalXp = Math.max(0, Math.round(Number(d.totalXp || 0)));
    const lastWateredDate = typeof d.lastWateredDate === 'string' ? d.lastWateredDate : '';
    const today = getTodayIso();
    const status: GroveStatus = isTreeResting(lastWateredDate, today) ? 'resting' : 'active';
    const plantedAtMs = typeof d.plantedAtMs === 'number' ? d.plantedAtMs : Date.now();
    const pct = getGroveProgressPercent(totalXp);
    const days = getDaysSincePlanted(plantedAtMs);
    return {
      speciesId: normalizeSpecies(d.speciesId),
      nickname: typeof d.nickname === 'string' ? d.nickname.slice(0, GROVE_LIMITS.NICKNAME_MAX) : '',
      plantedAtMs,
      totalXp,
      stage: getGroveStage(totalXp),
      lastWateredDate,
      streakDays: Math.max(0, Math.round(Number(d.streakDays || 0))),
      bonusTaskCount: Math.max(0, Math.round(Number(d.bonusTaskCount || 0))),
      status,
      temaEligible: days >= GROVE_TARGET_DAYS && pct >= 100,
      temaClaimStatus: normalizeClaimStatus(d.temaClaimStatus),
      ...(typeof d.temaClaimNote === 'string' ? { temaClaimNote: d.temaClaimNote } : {}),
      logs: normalizeLogs(d.logs),
      updatedAtMs: typeof d.updatedAtMs === 'number' ? d.updatedAtMs : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveGuestGroveTree(tree: GroveTreeData): void {
  try {
    localStorage.setItem(GUEST_GROVE_KEY, JSON.stringify(tree));
  } catch {
    // Ignore storage quota issues
  }
}

export function subscribeMyGroveTree(
  uid: string,
  onTree: (tree: GroveTreeData | null) => void
): () => void {
  const safeUid = sanitizeId(uid);
  return onSnapshot(
    treeDocRef(safeUid),
    (snap) => {
      if (!snap.exists()) {
        onTree(null);
        return;
      }
      const d = snap.data();
      const totalXp = Math.max(0, Math.round(Number(d.totalXp || 0)));
      const lastWateredDate = typeof d.lastWateredDate === 'string' ? d.lastWateredDate : '';
      const today = getTodayIso();
      const status: GroveStatus = isTreeResting(lastWateredDate, today) ? 'resting' : 'active';
      const plantedAtMs = toMs(d.plantedAt) || Date.now();
      const pct = getGroveProgressPercent(totalXp);
      const days = getDaysSincePlanted(plantedAtMs);
      onTree({
        speciesId: normalizeSpecies(d.speciesId),
        nickname: typeof d.nickname === 'string' ? d.nickname.slice(0, GROVE_LIMITS.NICKNAME_MAX) : '',
        plantedAtMs,
        totalXp,
        stage: getGroveStage(totalXp),
        lastWateredDate,
        streakDays: Math.max(0, Math.round(Number(d.streakDays || 0))),
        bonusTaskCount: Math.max(0, Math.round(Number(d.bonusTaskCount || 0))),
        status,
        temaEligible: Boolean(d.temaEligible) || (days >= GROVE_TARGET_DAYS && pct >= 100),
        temaClaimStatus: normalizeClaimStatus(d.temaClaimStatus),
        ...(typeof d.temaClaimNote === 'string' ? { temaClaimNote: d.temaClaimNote } : {}),
        logs: normalizeLogs(d.logs),
        updatedAtMs: toMs(d.updatedAt),
      });
    },
    (error) => {
      console.error('Grove tree subscription error:', error);
      onTree(null);
    }
  );
}

export function subscribePublicGrove(
  onList: (items: GrovePublicRecord[]) => void
): () => void {
  const q = query(GROVE_PUBLIC_COL, limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const today = getTodayIso();
      const items: GrovePublicRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const totalXp = Math.max(0, Math.round(Number(d.totalXp || 0)));
        const pct = Math.min(100, Math.max(0, Number(d.progressPercent ?? getGroveProgressPercent(totalXp))));
        const status: GroveStatus = d.status === 'resting' ? 'resting' : 'active';
        const plantedAtMs = toMs(d.plantedAt) || Date.now();
        return {
          uid: typeof d.uid === 'string' ? d.uid : docSnap.id,
          ownerName: typeof d.ownerName === 'string' ? d.ownerName : 'Koruluk Dostu',
          speciesId: normalizeSpecies(d.speciesId),
          nickname: typeof d.nickname === 'string' ? d.nickname : '',
          stage: getGroveStage(totalXp),
          totalXp,
          progressPercent: pct,
          streakDays: Math.max(0, Math.round(Number(d.streakDays || 0))),
          status:
            status === 'resting' || (typeof d.lastWateredDate === 'string' && isTreeResting(d.lastWateredDate, today))
              ? 'resting'
              : 'active',
          temaClaimStatus: normalizeClaimStatus(d.temaClaimStatus),
          ...(typeof d.temaClaimNote === 'string' ? { temaClaimNote: d.temaClaimNote } : {}),
          plantedAtMs,
          updatedAtMs: toMs(d.updatedAt),
        };
      });
      items.sort((a, b) => b.totalXp - a.totalXp || b.updatedAtMs - a.updatedAtMs);
      onList(items);
    },
    (error) => {
      console.error('Public grove subscription error:', error);
      onList([]);
    }
  );
}

export async function plantGroveTree(params: {
  uid: string;
  ownerName: string;
  speciesId: GroveSpeciesId;
  nickname: string;
}): Promise<GroveTreeData> {
  const safeUid = sanitizeId(params.uid);
  const safeName = (params.ownerName.trim() || 'Koruluk Dostu').slice(0, 40);
  const safeNickname = params.nickname.trim().slice(0, GROVE_LIMITS.NICKNAME_MAX);
  const today = getTodayIso();
  const initialLog: GroveLogEntry = {
    date: today,
    source: 'plant',
    xp: 0,
    message: safeNickname
      ? `"${safeNickname}" toprağa emanet edildi.`
      : 'İlk tohum toprağa emanet edildi.',
  };

  const batch = writeBatch(db);
  batch.set(treeDocRef(safeUid), {
    speciesId: params.speciesId,
    nickname: safeNickname,
    plantedAt: serverTimestamp(),
    totalXp: 0,
    stage: 1,
    lastWateredDate: '',
    streakDays: 0,
    bonusTaskCount: 0,
    status: 'active',
    temaEligible: false,
    temaClaimStatus: 'none',
    logs: [initialLog],
    updatedAt: serverTimestamp(),
  });
  batch.set(publicDocRef(safeUid), {
    uid: safeUid,
    ownerName: safeName,
    speciesId: params.speciesId,
    nickname: safeNickname,
    stage: 1,
    totalXp: 0,
    progressPercent: 0,
    streakDays: 0,
    status: 'active',
    temaClaimStatus: 'none',
    plantedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      speciesId: params.speciesId,
      nickname: safeNickname,
      plantedAtMs: Date.now(),
      totalXp: 0,
      stage: 1,
      lastWateredDate: '',
      streakDays: 0,
      bonusTaskCount: 0,
      status: 'active',
      temaEligible: false,
      temaClaimStatus: 'none',
      logs: [initialLog],
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${safeUid}/grove/tree`);
  }
}

export async function updateGroveNickname(params: {
  uid: string;
  ownerName: string;
  nickname: string;
}): Promise<void> {
  const safeUid = sanitizeId(params.uid);
  const safeName = (params.ownerName.trim() || 'Koruluk Dostu').slice(0, 40);
  const safeNickname = params.nickname.trim().slice(0, GROVE_LIMITS.NICKNAME_MAX);
  const batch = writeBatch(db);
  batch.update(treeDocRef(safeUid), {
    nickname: safeNickname,
    updatedAt: serverTimestamp(),
  });
  batch.update(publicDocRef(safeUid), {
    ownerName: safeName,
    nickname: safeNickname,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}/grove/tree`);
  }
}

export function computeNextGroveState(params: {
  current: GroveTreeData;
  source: GroveXpSource;
  baseXp: number;
  label: string;
}): {
  next: GroveTreeData;
  xpEarned: number;
  multiplier: number;
  tier: 'primary' | 'support' | 'base';
  alreadyWateredToday: boolean;
} {
  const { current, source, baseXp, label } = params;
  const today = getTodayIso();

  if (source === 'water' && current.lastWateredDate === today) {
    return {
      current: current,
      next: current,
      xpEarned: 0,
      multiplier: 1,
      tier: 'base',
      alreadyWateredToday: true,
    } as {
      next: GroveTreeData;
      xpEarned: number;
      multiplier: number;
      tier: 'primary' | 'support' | 'base';
      alreadyWateredToday: boolean;
    };
  }

  const { multiplier, tier } = getTreeXpMultiplier(current.speciesId, source);
  const rawBase = source === 'water' ? GROVE_WATER_BASE_XP : baseXp;
  const xpEarned = Math.max(1, Math.min(500, Math.round(rawBase * multiplier)));
  const totalXp = Math.min(500000, current.totalXp + xpEarned);
  const stage = getGroveStage(totalXp);
  const pct = getGroveProgressPercent(totalXp);
  const days = getDaysSincePlanted(current.plantedAtMs);
  const temaEligible = current.temaEligible || (days >= GROVE_TARGET_DAYS && pct >= 100);

  let nextStreak = current.streakDays;
  let nextLastWatered = current.lastWateredDate;
  let nextStatus: GroveStatus = current.status;

  if (source === 'water') {
    const gap = current.lastWateredDate ? computeDaysBetweenIso(current.lastWateredDate, today) : 0;
    nextStreak = !current.lastWateredDate ? 1 : gap === 1 ? current.streakDays + 1 : 1;
    nextLastWatered = today;
    nextStatus = 'active';
  }

  const bonusTaskCount =
    tier === 'primary' && source !== 'water'
      ? current.bonusTaskCount + 1
      : current.bonusTaskCount;

  const multTag = multiplier > 1 ? ` (${multiplier}×)` : '';
  const entry: GroveLogEntry = {
    date: today,
    source: String(source).slice(0, 32),
    xp: xpEarned,
    message: `${label}${multTag} · +${xpEarned} XP`.slice(0, GROVE_LIMITS.LOG_MESSAGE_MAX),
  };

  const nextLogs = [entry, ...current.logs].slice(0, GROVE_LIMITS.LOGS_MAX);

  return {
    next: {
      ...current,
      totalXp,
      stage,
      lastWateredDate: nextLastWatered,
      streakDays: nextStreak,
      bonusTaskCount,
      status: nextStatus,
      temaEligible,
      logs: nextLogs,
      updatedAtMs: Date.now(),
    },
    xpEarned,
    multiplier,
    tier,
    alreadyWateredToday: false,
  };
}

export async function persistGroveProgress(params: {
  uid: string;
  ownerName: string;
  next: GroveTreeData;
}): Promise<void> {
  const safeUid = sanitizeId(params.uid);
  const safeName = (params.ownerName.trim() || 'Koruluk Dostu').slice(0, 40);
  const pct = getGroveProgressPercent(params.next.totalXp);
  const batch = writeBatch(db);
  batch.update(treeDocRef(safeUid), {
    totalXp: params.next.totalXp,
    stage: params.next.stage,
    lastWateredDate: params.next.lastWateredDate,
    streakDays: params.next.streakDays,
    bonusTaskCount: params.next.bonusTaskCount,
    status: params.next.status,
    temaEligible: params.next.temaEligible,
    logs: params.next.logs,
    updatedAt: serverTimestamp(),
  });
  batch.update(publicDocRef(safeUid), {
    ownerName: safeName,
    stage: params.next.stage,
    totalXp: params.next.totalXp,
    progressPercent: pct,
    streakDays: params.next.streakDays,
    status: params.next.status,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}/grove/tree`);
  }
}

export async function requestTemaSaplingClaim(params: {
  uid: string;
  current: GroveTreeData;
}): Promise<void> {
  const safeUid = sanitizeId(params.uid);
  const pct = getGroveProgressPercent(params.current.totalXp);
  const days = getDaysSincePlanted(params.current.plantedAtMs);
  if (!params.current.temaEligible && (days < GROVE_TARGET_DAYS || pct < 100)) {
    throw new Error('TEMA fidan talebi için 365 gün ve %100 büyüme şartı sağlanmalıdır.');
  }
  const batch = writeBatch(db);
  batch.update(treeDocRef(safeUid), {
    temaEligible: true,
    temaClaimStatus: 'pending',
    updatedAt: serverTimestamp(),
  });
  batch.update(publicDocRef(safeUid), {
    progressPercent: Math.max(100, pct),
    temaClaimStatus: 'pending',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}/grove/tree`);
  }
}

export async function adminUpdateTemaClaimStatus(params: {
  targetUid: string;
  status: 'pending' | 'donated';
  note: string;
}): Promise<void> {
  const safeUid = sanitizeId(params.targetUid);
  const cleanNote = params.note.trim().slice(0, GROVE_LIMITS.CLAIM_NOTE_MAX);
  try {
    // Update public queue first & private tree atomically
    const batch = writeBatch(db);
    batch.update(publicDocRef(safeUid), {
      temaClaimStatus: params.status,
      temaClaimNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
    batch.update(treeDocRef(safeUid), {
      temaClaimStatus: params.status,
      temaClaimNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    // Fallback if private tree doc path is missing in an edge case
    await updateDoc(publicDocRef(safeUid), {
      temaClaimStatus: params.status,
      temaClaimNote: cleanNote,
      updatedAt: serverTimestamp(),
    }).catch(() => handleFirestoreError(error, OperationType.UPDATE, `grovePublic/${safeUid}`));
  }
}

export const GROVE_MAX_XP = GROVE_TARGET_XP;
