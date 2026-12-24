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

  let attemptedCardId: string | undefined;
  let profileWasRead = false;

  const complete = () =>
    runTransaction(db, async (transaction) => {
      const profileSnapshot = await transaction.get(profileRef);

      if (!profileSnapshot.exists()) {
        throw new Error('User profile not found.');
      }

      const cardSnapshot = await transaction.get(cardRef);
      const profile = profileSnapshot.data() as UserProfileData;
      attemptedCardId = profile.lastCompletedCardId;
      profileWasRead = true;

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

      const nextProfile = {
        ...outcome.nextProfile,
        lastCompletedCardId: safeCardId,
      };

      transaction.update(profileRef, {
        xp: nextProfile.xp,
        maxXp: nextProfile.maxXp,
        level: nextProfile.level,
        completedCount: nextProfile.completedCount,
        categoryCounts: nextProfile.categoryCounts,
        streakDays: nextProfile.streakDays,
        lastActiveDate: nextProfile.lastActiveDate,
        lastCompletedCardId: safeCardId,
        updatedAt: serverTimestamp(),
      });

      return {
        record,
        profile: nextProfile,
        outcome,
      };
    });

  try {
    return await complete();
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !('code' in error) ||
      error.code !== 'permission-denied' ||
      !profileWasRead
    ) {
      throw error;
    }

    const current = await runTransaction(db, async (transaction) => {
      const profileSnapshot = await transaction.get(profileRef);
      const cardSnapshot = await transaction.get(cardRef);

      if (!profileSnapshot.exists()) {
        return null;
      }

      return {
        profile: profileSnapshot.data() as UserProfileData,
        record: cardSnapshot.exists()
          ? (cardSnapshot.data() as SavedCardRecord)
          : undefined,
      };
    }).catch(() => null);

    if (!current) {
      throw error;
    }

    if (current.record?.isCompleted) {
      return {
        record: current.record,
        profile: current.profile,
        outcome: null,
      };
    }

    if (current.profile.lastCompletedCardId !== attemptedCardId) {
      return await complete();
    }

    throw error;
  }
}
