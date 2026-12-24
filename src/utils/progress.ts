import {
  BADGE_DEFINITIONS,
  EMPTY_CATEGORY_COUNTS,
  getBadgeProgress,
  type BadgeDefinition,
  type CategoryName,
  type SavedCardRecord,
  type UserProfileData,
} from '../types/bosluk';
import { getTodayIso } from './date';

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

export function applyBonusXpProgress(
  profile: UserProfileData,
  xpEarned: number
): { nextProfile: UserProfileData; leveledUp: boolean; xpEarned: number } {
  const safeEarned = Math.max(0, Math.min(60, Math.round(xpEarned)));
  let nextXp = profile.xp + safeEarned;
  let nextLevel = profile.level;
  let nextMaxXp = profile.maxXp;
  let leveledUp = false;

  while (nextXp >= nextMaxXp && nextLevel < 999) {
    nextXp -= nextMaxXp;
    nextLevel += 1;
    nextMaxXp = Math.min(1000000, Math.round(nextMaxXp * 1.5));
    leveledUp = true;
  }

  return {
    nextProfile: {
      ...profile,
      xp: Math.min(1000000, nextXp),
      maxXp: nextMaxXp,
      level: nextLevel,
    },
    leveledUp,
    xpEarned: safeEarned,
  };
}

