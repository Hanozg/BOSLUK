import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import {
  EMPTY_CATEGORY_COUNTS,
  type UserProfileData,
} from '../src/types/bosluk';
import { getTodayIso } from '../src/utils/date';
import { applyCardCompletionProgress } from '../src/utils/progress';

beforeEach(() => {
  mock.timers.enable({
    apis: ['Date'],
    now: new Date(2026, 11, 24, 12),
  });
});

afterEach(() => {
  mock.timers.reset();
});

function createProfile(
  overrides: Partial<UserProfileData> = {}
): UserProfileData {
  return {
    uid: 'test-user',
    username: 'Test User',
    email: 'test@example.com',
    location: 'Türkiye',
    theme: 'Orijinal Krem',
    hasCustomTheme: false,
    xp: 0,
    maxXp: 100,
    level: 1,
    completedCount: 0,
    categoryCounts: { ...EMPTY_CATEGORY_COUNTS },
    streakDays: 1,
    lastActiveDate: '2026-12-24',
    ...overrides,
  };
}

test('Returns the current local date', () => {
  assert.equal(getTodayIso(), '2026-12-24');
});

test('Completing a card awards 25 XP by default', () => {
  const result = applyCardCompletionProgress(createProfile(), 'Kitap');

  assert.equal(result.xpEarned, 25);
  assert.equal(result.nextProfile.xp, 25);
  assert.equal(result.nextProfile.level, 1);
  assert.equal(result.leveledUp, false);
});

test('Reaching the XP threshold increases the level', () => {
  const result = applyCardCompletionProgress(
    createProfile({ xp: 75 }),
    'Kitap'
  );

  assert.equal(result.nextProfile.xp, 0);
  assert.equal(result.nextProfile.level, 2);
  assert.equal(result.nextProfile.maxXp, 150);
  assert.equal(result.leveledUp, true);
});

test('Remaining XP carries over to the next level', () => {
  const result = applyCardCompletionProgress(
    createProfile({ xp: 90 }),
    'Kitap'
  );

  assert.equal(result.nextProfile.xp, 15);
  assert.equal(result.nextProfile.level, 2);
  assert.equal(result.nextProfile.maxXp, 150);
});

test('A large XP reward can increase multiple levels', () => {
  const result = applyCardCompletionProgress(
    createProfile(),
    'Kitap',
    300
  );

  assert.equal(result.xpEarned, 300);
  assert.equal(result.nextProfile.xp, 50);
  assert.equal(result.nextProfile.level, 3);
  assert.equal(result.nextProfile.maxXp, 225);
  assert.equal(result.leveledUp, true);
});

test('Level cannot exceed 999', () => {
  const result = applyCardCompletionProgress(
    createProfile({ level: 999, xp: 90 }),
    'Kitap'
  );

  assert.equal(result.nextProfile.level, 999);
  assert.equal(result.nextProfile.xp, 115);
  assert.equal(result.leveledUp, false);
});

test('Completing a card increases the correct category count', () => {
  const result = applyCardCompletionProgress(
    createProfile(),
    'Müzik'
  );

  assert.equal(result.nextProfile.completedCount, 1);
  assert.equal(result.nextProfile.categoryCounts.Müzik, 1);
  assert.equal(result.nextProfile.categoryCounts.Kitap, 0);
});

test('Completing another card on the same day preserves the streak', () => {
  const result = applyCardCompletionProgress(
    createProfile({ streakDays: 5 }),
    'Kitap'
  );

  assert.equal(result.nextProfile.streakDays, 5);
  assert.equal(result.nextProfile.lastActiveDate, '2026-12-24');
});

test('Completing a card on the next day increases the streak', () => {
  const result = applyCardCompletionProgress(
    createProfile({
      streakDays: 2,
      lastActiveDate: '2026-12-23',
    }),
    'Kitap'
  );

  assert.equal(result.nextProfile.streakDays, 3);
  assert.equal(result.nextProfile.lastActiveDate, '2026-12-24');
});

test('Missing a day resets the streak to one', () => {
  const result = applyCardCompletionProgress(
    createProfile({
      streakDays: 5,
      lastActiveDate: '2026-12-22',
    }),
    'Kitap'
  );

  assert.equal(result.nextProfile.streakDays, 1);
});

test('The first completed card unlocks the first activity badge', () => {
  const result = applyCardCompletionProgress(createProfile(), 'Kitap');

  assert.deepEqual(
    result.newlyUnlockedBadges.map((badge) => badge.id),
    ['ilk_adim']
  );
});

test('Previously unlocked badges are not awarded again', () => {
  const result = applyCardCompletionProgress(
    createProfile({
      completedCount: 1,
      categoryCounts: {
        ...EMPTY_CATEGORY_COUNTS,
        Kitap: 1,
      },
    }),
    'Kitap'
  );

  assert.deepEqual(result.newlyUnlockedBadges, []);
});

test('Completing a card does not mutate the original profile', () => {
  const profile = createProfile();
  const original = structuredClone(profile);

  const result = applyCardCompletionProgress(profile, 'Kitap');

  assert.deepEqual(profile, original);
  assert.notEqual(result.nextProfile, profile);
  assert.notEqual(
    result.nextProfile.categoryCounts,
    profile.categoryCounts
  );
});

test('Progress counters respect their existing upper limits', () => {
  const result = applyCardCompletionProgress(
    createProfile({
      level: 999,
      xp: 1000000,
      maxXp: 1000000,
      completedCount: 100000,
      streakDays: 10000,
      lastActiveDate: '2026-12-23',
      categoryCounts: {
        ...EMPTY_CATEGORY_COUNTS,
        Kitap: 10000,
      },
    }),
    'Kitap'
  );

  assert.equal(result.nextProfile.xp, 1000000);
  assert.equal(result.nextProfile.completedCount, 100000);
  assert.equal(result.nextProfile.streakDays, 10000);
  assert.equal(result.nextProfile.categoryCounts.Kitap, 10000);
});

test('The next XP threshold cannot exceed one million', () => {
  const result = applyCardCompletionProgress(
    createProfile({
      xp: 799990,
      maxXp: 800000,
    }),
    'Kitap'
  );

  assert.equal(result.nextProfile.level, 2);
  assert.equal(result.nextProfile.xp, 15);
  assert.equal(result.nextProfile.maxXp, 1000000);
});
