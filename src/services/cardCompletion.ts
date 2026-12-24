import {
  doc,
  runTransaction,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import {
  sanitizeId,
  type ActivityCard,
  type SavedCardRecord,
  type UserProfileData,
} from '../types/bosluk';
import {
  applyCardCompletionProgress,
  type ProgressOutcome,
} from '../utils/progress';
import { buildSanitizedCardPayload } from '../utils/savedCard';

export interface CardCompletionResult {
  record: SavedCardRecord;
  profile: UserProfileData;
  outcome: ProgressOutcome | null;
}

export async function completeFirestoreCard(
  db: Firestore,
  uid: string,
  card: ActivityCard,
  savedCards?: Record<string, SavedCardRecord>
): Promise<CardCompletionResult> {
  const safeUid = sanitizeId(uid);
  const safeCardId = sanitizeId(card.id);
  const profileRef = doc(db, 'users', safeUid);
  const cardRef = doc(
    db, 'users', safeUid, 'savedCards', safeCardId
  );

  return runTransaction(db, async (transaction) => {
    const profileSnapshot = await transaction.get(profileRef);

    if (!profileSnapshot.exists()) {
      throw new Error('User profile not found.');
    }

    const cardSnapshot = await transaction.get(cardRef);
    const profile = profileSnapshot.data() as UserProfileData;
    const existing = cardSnapshot.exists()
      ? (cardSnapshot.data() as SavedCardRecord)
      : undefined;

    if (existing?.isCompleted) {
      return {
        record: existing,
        profile,
        outcome: null,
      };
    }

    const outcome = applyCardCompletionProgress(
      profile,
      existing?.category ?? card.category,
      25,
      savedCards
    );

    const nowIso = new Date().toISOString();

    const record: SavedCardRecord = existing
      ? {
          ...existing,
          isCompleted: true,
          completedAt: nowIso,
        }
      : buildSanitizedCardPayload(
          safeUid, card, false, true, nowIso
        );

    if (existing) {
      transaction.update(cardRef, {
        isCompleted: true,
        completedAt: nowIso,
        updatedAt: serverTimestamp(),
      });
    } else {
      transaction.set(cardRef, {
        ...record,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const nextProfile = outcome.nextProfile;

    transaction.update(profileRef, {
      xp: nextProfile.xp,
      maxXp: nextProfile.maxXp,
      level: nextProfile.level,
      completedCount: nextProfile.completedCount,
      categoryCounts: nextProfile.categoryCounts,
      streakDays: nextProfile.streakDays,
      lastActiveDate: nextProfile.lastActiveDate,
      updatedAt: serverTimestamp(),
    });

    return {
      record,
      profile: nextProfile,
      outcome,
    };
  });
}
