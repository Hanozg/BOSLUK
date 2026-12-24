import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  writeBatch,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';

import { completeFirestoreCard } from './src/services/cardCompletion';
import type { ActivityCard } from './src/types/bosluk';

let env: RulesTestEnvironment;

function createProfile(uid: string) {
  return {
    uid,
    username: 'Test User',
    email: `${uid}@example.com`,
    location: 'İstanbul, Türkiye',
    theme: 'Orijinal Krem',
    hasCustomTheme: false,
    xp: 0,
    maxXp: 100,
    level: 1,
    completedCount: 0,
    categoryCounts: {
      Kitap: 0,
      Film: 0,
      Dizi: 0,
      Satranç: 0,
      Yemek: 0,
      Spor: 0,
      Sudoku: 0,
      Örgü: 0,
      'Anime & Manga': 0,
      Müzik: 0,
    },
    streakDays: 1,
    lastActiveDate: '2026-12-24',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

async function seedProfile(uid: string) {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(context.firestore(), 'users', uid),
      createProfile(uid),
    );
  });
}

before(async () => {
  assert.equal(
    process.env.FIRESTORE_EMULATOR_HOST,
    '127.0.0.1:8080',
  );

  env = await initializeTestEnvironment({
    projectId: 'demo-bosluk',
    firestore: {
      host: '127.0.0.1',
      port: 8080,
    },
  });

  await env.clearFirestore();

  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users/alice'), {
      uid: 'alice',
      username: 'Alice',
    });
  });
});

after(async () => {
  if (env) {
    await env.cleanup();
  }
});

test('User can read their own profile', async () => {
  const db = env.authenticatedContext('alice').firestore();
  const snapshot = await assertSucceeds(
    getDoc(doc(db, 'users/alice')),
  );

  assert.equal(snapshot.exists(), true);
  assert.equal(snapshot.data()?.uid, 'alice');
});

test('Unauthenticated user cannot read a profile', async () => {
  const db = env.unauthenticatedContext().firestore();

  await assertFails(getDoc(doc(db, 'users/alice')));
});

test('User cannot read another user profile', async () => {
  const db = env.authenticatedContext('bob').firestore();

  await assertFails(getDoc(doc(db, 'users/alice')));
});

test('User cannot list all profiles', async () => {
  const db = env.authenticatedContext('alice').firestore();

  await assertFails(getDocs(collection(db, 'users')));
});

test('Verified user can create their own profile', async () => {
  const uid = 'verified-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();
  const ref = doc(db, 'users', uid);

  await assertSucceeds(setDoc(ref, createProfile(uid)));

  const snapshot = await assertSucceeds(getDoc(ref));

  assert.equal(snapshot.exists(), true);
  assert.equal(snapshot.data()?.uid, uid);
  assert.equal(snapshot.data()?.xp, 0);
  assert.equal(snapshot.data()?.level, 1);
});

test('Unverified user cannot create a profile', async () => {
  const uid = 'unverified-user';
  const db = env.authenticatedContext(uid, {
    email_verified: false,
  }).firestore();

  await assertFails(
    setDoc(doc(db, 'users', uid), createProfile(uid)),
  );
});

test('User cannot create another user profile', async () => {
  const db = env.authenticatedContext('profile-owner', {
    email_verified: true,
  }).firestore();

  await assertFails(
    setDoc(doc(db, 'users', 'another-user'), createProfile('another-user')),
  );
});

test('User cannot create a profile with a mismatched UID', async () => {
  const uid = 'identity-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(
    setDoc(doc(db, 'users', uid), {
      ...createProfile(uid),
      uid: 'different-user',
    }),
  );
});

test('User cannot create a profile with unauthorized fields', async () => {
  const uid = 'extra-field-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(
    setDoc(doc(db, 'users', uid), {
      ...createProfile(uid),
      isAdmin: true,
    }),
  );
});

test('Verified user can update their profile details', async () => {
  const uid = 'profile-details-user';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();
  const ref = doc(db, 'users', uid);

  await assertSucceeds(updateDoc(ref, {
    username: 'Updated User',
    location: 'İzmir, Türkiye',
    updatedAt: serverTimestamp(),
  }));

  const snapshot = await assertSucceeds(getDoc(ref));

  assert.equal(snapshot.data()?.username, 'Updated User');
  assert.equal(snapshot.data()?.location, 'İzmir, Türkiye');
  assert.equal(snapshot.data()?.uid, uid);
});

test('Verified user can update their theme', async () => {
  const uid = 'profile-theme-user';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();
  const ref = doc(db, 'users', uid);

  await assertSucceeds(updateDoc(ref, {
    theme: 'Siber Mavi',
    hasCustomTheme: true,
    updatedAt: serverTimestamp(),
  }));

  const snapshot = await assertSucceeds(getDoc(ref));

  assert.equal(snapshot.data()?.theme, 'Siber Mavi');
  assert.equal(snapshot.data()?.hasCustomTheme, true);
});

test('Unverified user cannot update their profile', async () => {
  const uid = 'unverified-update-user';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: false,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    theme: 'Siber Mavi',
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot update another user profile', async () => {
  const uid = 'cross-update-owner';
  await seedProfile(uid);

  const db = env.authenticatedContext('cross-update-user', {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    username: 'Updated User',
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot update their profile with an invalid theme', async () => {
  const uid = 'invalid-theme-user';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    theme: 'Invalid Theme',
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot update their profile with an oversized username', async () => {
  const uid = 'oversized-username-user';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    username: 'A'.repeat(41),
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot change their profile UID', async () => {
  const uid = 'immutable-uid-user';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    uid: 'different-user',
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot change their profile creation timestamp', async () => {
  const uid = 'immutable-created-at-user';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    createdAt: Timestamp.fromMillis(0),
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot supply a forged profile update timestamp', async () => {
  const uid = 'forged-updated-at-user';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    username: 'Updated User',
    updatedAt: Timestamp.fromMillis(0),
  }));
});

test('User cannot create a profile with a forged creation timestamp', async () => {
  const uid = 'forged-creation-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(db, 'users', uid), {
    ...createProfile(uid),
    createdAt: Timestamp.fromMillis(0),
  }));
});

test('User cannot create a profile with a forged update timestamp', async () => {
  const uid = 'forged-update-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(db, 'users', uid), {
    ...createProfile(uid),
    updatedAt: Timestamp.fromMillis(0),
  }));
});

test('User cannot delete their own profile', async () => {
  const uid = 'profile-delete-user';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();
  const ref = doc(db, 'users', uid);

  await assertFails(deleteDoc(ref));

  const snapshot = await assertSucceeds(getDoc(ref));
  assert.equal(snapshot.exists(), true);
});

test('User cannot create a profile with nonzero XP', async () => {
  const uid = 'initial-xp-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(db, 'users', uid), {
    ...createProfile(uid),
    xp: 25,
  }));
});

test('User cannot create a profile with modified max XP', async () => {
  const uid = 'initial-max-xp-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(db, 'users', uid), {
    ...createProfile(uid),
    maxXp: 150,
  }));
});

test('User cannot create a profile above level one', async () => {
  const uid = 'initial-level-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(db, 'users', uid), {
    ...createProfile(uid),
    level: 2,
  }));
});

test('User cannot create a profile with completed activities', async () => {
  const uid = 'initial-completed-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(db, 'users', uid), {
    ...createProfile(uid),
    completedCount: 1,
  }));
});

test('User cannot create a profile with nonzero category counts', async () => {
  const uid = 'initial-category-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();
  const profile = createProfile(uid);

  await assertFails(setDoc(doc(db, 'users', uid), {
    ...profile,
    categoryCounts: {
      ...profile.categoryCounts,
      Kitap: 1,
    },
  }));
});

test('User cannot create a profile with missing category counts', async () => {
  const uid = 'initial-missing-category-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(db, 'users', uid), {
    ...createProfile(uid),
    categoryCounts: {},
  }));
});

test('User cannot create a profile with an inflated streak', async () => {
  const uid = 'initial-streak-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(db, 'users', uid), {
    ...createProfile(uid),
    streakDays: 10,
  }));
});

test('User can create a profile with a custom theme', async () => {
  const uid = 'initial-custom-theme-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();
  const ref = doc(db, 'users', uid);

  await assertSucceeds(setDoc(ref, {
    ...createProfile(uid),
    theme: 'Siber Mavi',
    hasCustomTheme: true,
  }));

  const snapshot = await assertSucceeds(getDoc(ref));

  assert.equal(snapshot.data()?.theme, 'Siber Mavi');
  assert.equal(snapshot.data()?.hasCustomTheme, true);
  assert.equal(snapshot.data()?.xp, 0);
  assert.equal(snapshot.data()?.level, 1);
});

test('User can update progress after profile creation', async () => {
  const uid = 'normal-progress-user';
  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();
  const ref = doc(db, 'users', uid);
  const profile = createProfile(uid);

  await assertSucceeds(setDoc(ref, profile));

  await assertSucceeds(
    completeFirestoreCard(
      ref.firestore,
      uid,
      createActivityCard('normal-progress-card')
    )
  );

  const snapshot = await assertSucceeds(getDoc(ref));

  assert.equal(snapshot.data()?.xp, 25);
  assert.equal(snapshot.data()?.level, 1);
  assert.equal(snapshot.data()?.completedCount, 1);
  assert.equal(snapshot.data()?.categoryCounts.Kitap, 1);
});

test('Existing user can update profile details without losing progress', async () => {
  const uid = 'existing-progress-user';
  const profile = createProfile(uid);

  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', uid), {
      ...profile,
      xp: 25,
      maxXp: 150,
      level: 2,
      completedCount: 5,
      categoryCounts: {
        ...profile.categoryCounts,
        Kitap: 5,
      },
    });
  });

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();
  const ref = doc(db, 'users', uid);

  await assertSucceeds(updateDoc(ref, {
    username: 'Updated User',
    location: 'İzmir, Türkiye',
    updatedAt: serverTimestamp(),
  }));

  const snapshot = await assertSucceeds(getDoc(ref));

  assert.equal(snapshot.data()?.username, 'Updated User');
  assert.equal(snapshot.data()?.location, 'İzmir, Türkiye');
  assert.equal(snapshot.data()?.xp, 25);
  assert.equal(snapshot.data()?.maxXp, 150);
  assert.equal(snapshot.data()?.level, 2);
  assert.equal(snapshot.data()?.completedCount, 5);
  assert.equal(snapshot.data()?.categoryCounts.Kitap, 5);
});

function createActivityCard(
  id: string,
  category: ActivityCard['category'] = 'Kitap'
): ActivityCard {
  return {
    id,
    category,
    subCategory: 'Genel',
    title: 'Test Activity',
    duration: '30-45 Dakika' as ActivityCard['duration'],
    summary: 'Test summary',
    backSummary: 'Test details',
  };
}

test('Completing a new card atomically awards XP', async () => {
  const uid = 'atomic-new-card';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const card = createActivityCard('card-1');
  const result = await completeFirestoreCard(doc(db, 'users', uid).firestore, uid, card);

  assert.equal(result.outcome?.xpEarned, 25);
  assert.equal(result.record.isCompleted, true);
  assert.equal(result.profile.xp, 25);

  const profile = await getDoc(doc(db, 'users', uid));
  const savedCard = await getDoc(
    doc(db, 'users', uid, 'savedCards', card.id)
  );

  assert.equal(profile.data()?.xp, 25);
  assert.equal(profile.data()?.completedCount, 1);
  assert.equal(profile.data()?.categoryCounts.Kitap, 1);
  assert.equal(savedCard.data()?.isCompleted, true);
  assert.equal(savedCard.data()?.isFavorite, false);
});

test('Completing a favorite card preserves its favorite status', async () => {
  const uid = 'atomic-favorite-card';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const card = createActivityCard('favorite-card');
  const ref = doc(db, 'users', uid, 'savedCards', card.id);

  await setDoc(ref, {
    ownerId: uid,
    cardId: card.id,
    category: card.category,
    subCategory: card.subCategory,
    title: card.title,
    duration: card.duration,
    summary: card.summary,
    backSummary: card.backSummary,
    poster: '',
    isFavorite: true,
    isCompleted: false,
    completedAt: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const before = await getDoc(ref);
  const result = await completeFirestoreCard(doc(db, 'users', uid).firestore, uid, card);
  const after = await getDoc(ref);

  assert.equal(result.record.isFavorite, true);
  assert.equal(result.record.isCompleted, true);
  assert.equal(after.data()?.isFavorite, true);
  assert.equal(after.data()?.isCompleted, true);
  assert.deepEqual(
    after.data()?.createdAt,
    before.data()?.createdAt
  );
  assert.equal(result.profile.xp, 25);
});

test('Completing the same card twice does not award duplicate XP', async () => {
  const uid = 'atomic-duplicate-card';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const card = createActivityCard('duplicate-card');

  const first = await completeFirestoreCard(doc(db, 'users', uid).firestore, uid, card);

  const profileRef = doc(db, 'users', uid);
  const cardRef = doc(db, 'users', uid, 'savedCards', card.id);

  const beforeProfile = await getDoc(profileRef);
  const beforeCard = await getDoc(cardRef);

  const second = await completeFirestoreCard(doc(db, 'users', uid).firestore, uid, card);

  assert.equal(first.outcome?.xpEarned, 25);
  assert.equal(second.outcome, null);
  assert.equal(second.profile.xp, 25);
  assert.equal(second.profile.completedCount, 1);
  assert.equal(second.record.completedAt, first.record.completedAt);

  const afterProfile = await getDoc(profileRef);
  const afterCard = await getDoc(cardRef);

  assert.deepEqual(afterProfile.data(), beforeProfile.data());
  assert.deepEqual(afterCard.data(), beforeCard.data());
});

test('Concurrent completion of the same card awards XP only once', async () => {
  const uid = 'atomic-concurrent-same';
  await seedProfile(uid);

  const firstDb = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const secondDb = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const card = createActivityCard('same-card');

  const results = await Promise.all([
    completeFirestoreCard(doc(firstDb, 'users', uid).firestore, uid, card),
    completeFirestoreCard(doc(secondDb, 'users', uid).firestore, uid, card),
  ]);

  assert.equal(
    results.filter((result) => result.outcome !== null).length,
    1
  );

  const profile = await getDoc(doc(firstDb, 'users', uid));

  assert.equal(profile.data()?.xp, 25);
  assert.equal(profile.data()?.completedCount, 1);
  assert.equal(profile.data()?.categoryCounts.Kitap, 1);
});

test('Concurrent completion of different cards preserves both rewards', async () => {
  const uid = 'atomic-concurrent-different';
  await seedProfile(uid);

  const firstDb = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const secondDb = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const firstCard = createActivityCard('book-card', 'Kitap');
  const secondCard = createActivityCard('music-card', 'Müzik');

  const results = await Promise.all([
    completeFirestoreCard(doc(firstDb, 'users', uid).firestore, uid, firstCard),
    completeFirestoreCard(doc(secondDb, 'users', uid).firestore, uid, secondCard),
  ]);

  assert.equal(results[0].outcome?.xpEarned, 25);
  assert.equal(results[1].outcome?.xpEarned, 25);

  const profile = await getDoc(doc(firstDb, 'users', uid));

  assert.equal(profile.data()?.xp, 50);
  assert.equal(profile.data()?.completedCount, 2);
  assert.equal(profile.data()?.categoryCounts.Kitap, 1);
  assert.equal(profile.data()?.categoryCounts.Müzik, 1);

  for (const card of [firstCard, secondCard]) {
    const snapshot = await getDoc(
      doc(firstDb, 'users', uid, 'savedCards', card.id)
    );

    assert.equal(snapshot.data()?.isCompleted, true);
  }
});

test('Card completion uses the latest stored profile progress', async () => {
  const uid = 'atomic-latest-profile';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const ref = doc(db, 'users', uid);

  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), 'users', uid), {
      xp: 90,
      updatedAt: serverTimestamp(),
    });
  });

  const result = await completeFirestoreCard(
    doc(db, 'users', uid).firestore, uid, createActivityCard('level-up-card')
  );

  assert.equal(result.profile.xp, 15);
  assert.equal(result.profile.level, 2);
  assert.equal(result.profile.maxXp, 150);
  assert.equal(result.outcome?.leveledUp, true);

  const profile = await getDoc(ref);

  assert.equal(profile.data()?.xp, 15);
  assert.equal(profile.data()?.level, 2);
  assert.equal(profile.data()?.maxXp, 150);
});

test('A rejected card write leaves profile progress unchanged', async () => {
  const uid = 'atomic-invalid-card';
  await seedProfile(uid);

  const card = createActivityCard('invalid-card');

  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(context.firestore(), 'users', uid, 'savedCards', card.id),
      {
        ownerId: uid,
        cardId: card.id,
        category: card.category,
        subCategory: card.subCategory,
        title: '',
        duration: card.duration,
        summary: card.summary,
        backSummary: card.backSummary,
        poster: '',
        isFavorite: true,
        isCompleted: false,
        completedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }
    );
  });

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const profileRef = doc(db, 'users', uid);
  const cardRef = doc(db, 'users', uid, 'savedCards', card.id);

  const beforeProfile = await getDoc(profileRef);
  const beforeCard = await getDoc(cardRef);

  assert.equal(beforeProfile.data()?.xp, 0);
  assert.equal(beforeCard.data()?.category, 'Kitap');
  assert.equal(beforeCard.data()?.title, '');
  assert.equal(beforeCard.data()?.isCompleted, false);

  await assertFails(
    completeFirestoreCard(profileRef.firestore, uid, card)
  );

  const afterProfile = await getDoc(profileRef);
  const afterCard = await getDoc(cardRef);

  assert.deepEqual(afterProfile.data(), beforeProfile.data());
  assert.deepEqual(afterCard.data(), beforeCard.data());
});

test('A rejected profile write does not save the completed card', async () => {
  const uid = 'atomic-invalid-profile';
  await seedProfile(uid);

  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), 'users', uid), {
      username: '',
    });
  });

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const card = createActivityCard('rollback-card');
  const profileRef = doc(db, 'users', uid);
  const before = await getDoc(profileRef);

  await assertFails(completeFirestoreCard(doc(db, 'users', uid).firestore, uid, card));

  const after = await getDoc(profileRef);
  const savedCard = await getDoc(
    doc(db, 'users', uid, 'savedCards', card.id)
  );

  assert.deepEqual(after.data(), before.data());
  assert.equal(savedCard.exists(), false);
});

test('Unverified users cannot complete cards or gain XP', async () => {
  const uid = 'atomic-unverified';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: false,
  }).firestore();

  const card = createActivityCard('unverified-card');

  await assertFails(completeFirestoreCard(doc(db, 'users', uid).firestore, uid, card));

  const profile = await getDoc(doc(db, 'users', uid));
  const savedCard = await getDoc(
    doc(db, 'users', uid, 'savedCards', card.id)
  );

  assert.equal(profile.data()?.xp, 0);
  assert.equal(profile.data()?.completedCount, 0);
  assert.equal(savedCard.exists(), false);
});

test('Users cannot complete cards for another user', async () => {
  const uid = 'atomic-other-owner';
  await seedProfile(uid);

  const attackerDb = env.authenticatedContext('atomic-other-user', {
    email_verified: true,
  }).firestore();

  const card = createActivityCard('other-user-card');

  await assertFails(
    completeFirestoreCard(doc(attackerDb, 'users', uid).firestore, uid, card)
  );

  const ownerDb = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const profile = await getDoc(doc(ownerDb, 'users', uid));
  const savedCard = await getDoc(
    doc(ownerDb, 'users', uid, 'savedCards', card.id)
  );

  assert.equal(profile.data()?.xp, 0);
  assert.equal(profile.data()?.completedCount, 0);
  assert.equal(savedCard.exists(), false);
});

test('User cannot directly modify XP', async () => {
  const uid = 'security-direct-xp';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const ref = doc(db, 'users', uid);

  await assertFails(updateDoc(ref, {
    xp: 500,
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot directly modify level', async () => {
  const uid = 'security-direct-level';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    level: 10,
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot directly modify max XP', async () => {
  const uid = 'security-direct-max-xp';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    maxXp: 500,
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot directly modify completed count', async () => {
  const uid = 'security-direct-completed';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    completedCount: 50,
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot directly modify category counts', async () => {
  const uid = 'security-direct-category';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    'categoryCounts.Kitap': 50,
    updatedAt: serverTimestamp(),
  }));
});

test('User cannot directly modify streak', async () => {
  const uid = 'security-direct-streak';
  await seedProfile(uid);

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(db, 'users', uid), {
    streakDays: 100,
    updatedAt: serverTimestamp(),
  }));
});


const invalidCompletionProgress = [
  {
    name: 'inflated XP',
    changes: { xp: 500 },
  },
  {
    name: 'an inflated level',
    changes: { level: 10 },
  },
  {
    name: 'a modified XP threshold',
    changes: { maxXp: 500 },
  },
  {
    name: 'an inflated completed count',
    changes: { completedCount: 50 },
  },
  {
    name: 'inflated category counts',
    changes: { 'categoryCounts.Kitap': 50 },
  },
  {
    name: 'an inflated streak',
    changes: { streakDays: 100 },
  },
];

for (const [index, scenario] of invalidCompletionProgress.entries()) {
  test(`Card completion cannot award ${scenario.name}`, async () => {
    const uid = `security-completion-${index}`;
    const cardId = 'security-card';

    await seedProfile(uid);

    const db = env.authenticatedContext(uid, {
      email_verified: true,
    }).firestore();

    const profileRef = doc(db, 'users', uid);
    const cardRef = doc(db, 'users', uid, 'savedCards', cardId);

    const before = await assertSucceeds(getDoc(profileRef));

    const batch = writeBatch(profileRef.firestore);

    batch.set(cardRef, {
      ownerId: uid,
      cardId,
      category: 'Kitap',
      subCategory: 'Genel',
      title: 'Test Activity',
      duration: '30-45 Dakika',
      summary: 'Test summary',
      backSummary: 'Test details',
      poster: '',
      isFavorite: false,
      isCompleted: true,
      completedAt: new Date().toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(profileRef, {
      xp: 25,
      completedCount: 1,
      'categoryCounts.Kitap': 1,
      lastCompletedCardId: cardId,
      updatedAt: serverTimestamp(),
      ...scenario.changes,
    });

    await assertFails(batch.commit());

    const after = await assertSucceeds(getDoc(profileRef));
    const savedCard = await assertSucceeds(getDoc(cardRef));

    assert.deepEqual(after.data(), before.data());
    assert.equal(savedCard.exists(), false);
  });
}


const completionLinkScenarios = [
  {
    name: 'Valid card and profile completion batch succeeds',
    mode: 'valid',
  },
  {
    name: 'Card cannot be completed without profile progress',
    mode: 'card-only',
  },
  {
    name: 'Profile cannot gain XP without a completed card',
    mode: 'profile-only',
  },
  {
    name: 'Completed card cannot award XP again',
    mode: 'replay',
  },
  {
    name: 'Two cards cannot be completed with one reward',
    mode: 'two-cards',
  },
];

for (const [index, scenario] of completionLinkScenarios.entries()) {
  test(scenario.name, async () => {
    const uid = `security-link-${index}`;
    const card = createActivityCard('linked-card');
    const secondCard = createActivityCard('second-card');

    await seedProfile(uid);

    const db = env.authenticatedContext(uid, {
      email_verified: true,
    }).firestore();

    const profileRef = doc(db, 'users', uid);
    const cardRef = doc(db, 'users', uid, 'savedCards', card.id);
    const secondCardRef = doc(
      db, 'users', uid, 'savedCards', secondCard.id
    );

    if (scenario.mode === 'replay') {
      await assertSucceeds(
        completeFirestoreCard(profileRef.firestore, uid, card)
      );

      await assertSucceeds(
        completeFirestoreCard(profileRef.firestore, uid, secondCard)
      );
    }

    const beforeProfile = await getDoc(profileRef);
    const beforeCard = await getDoc(cardRef);
    const beforeSecondCard = await getDoc(secondCardRef);

    const payload = {
      ownerId: uid,
      cardId: card.id,
      category: card.category,
      subCategory: card.subCategory,
      title: card.title,
      duration: card.duration,
      summary: card.summary,
      backSummary: card.backSummary,
      poster: '',
      isFavorite: false,
      isCompleted: true,
      completedAt: new Date().toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(profileRef.firestore);

    if (scenario.mode !== 'profile-only' && scenario.mode !== 'replay') {
      batch.set(cardRef, payload);
    }

    if (scenario.mode === 'replay') {
      batch.update(cardRef, {
        updatedAt: serverTimestamp(),
      });
    }

    if (scenario.mode === 'two-cards') {
      batch.set(secondCardRef, {
        ...payload,
        cardId: secondCard.id,
      });
    }

    if (scenario.mode !== 'card-only') {
      const profile = beforeProfile.data()!;

      batch.update(profileRef, {
        xp: profile.xp + 25,
        completedCount: profile.completedCount + 1,
        'categoryCounts.Kitap': profile.categoryCounts.Kitap + 1,
        lastCompletedCardId: card.id,
        updatedAt: serverTimestamp(),
      });
    }

    if (scenario.mode === 'valid') {
      await assertSucceeds(batch.commit());

      const profile = await getDoc(profileRef);
      const savedCard = await getDoc(cardRef);

      assert.equal(profile.data()?.xp, 25);
      assert.equal(profile.data()?.completedCount, 1);
      assert.equal(profile.data()?.categoryCounts.Kitap, 1);
      assert.equal(profile.data()?.lastCompletedCardId, card.id);
      assert.equal(savedCard.data()?.isCompleted, true);

      return;
    }

    await assertFails(batch.commit());

    const afterProfile = await getDoc(profileRef);
    const afterCard = await getDoc(cardRef);
    const afterSecondCard = await getDoc(secondCardRef);

    assert.deepEqual(afterProfile.data(), beforeProfile.data());
    assert.deepEqual(afterCard.data(), beforeCard.data());
    assert.deepEqual(afterSecondCard.data(), beforeSecondCard.data());
  });
}

test('User cannot create a profile with a completed card ID', async () => {
  const uid = 'security-initial-card-id';

  const db = env.authenticatedContext(uid, {
    email_verified: true,
  }).firestore();

  const ref = doc(db, 'users', uid);

  await assertFails(setDoc(ref, {
    ...createProfile(uid),
    lastCompletedCardId: 'fake-card',
  }));

  const profile = await getDoc(ref);

  assert.equal(profile.exists(), false);
});


const progressBoundaryScenarios = [
  {
    name: 'Exact XP threshold increases the level',
    initial: {
      xp: 75,
    },
    expected: {
      xp: 0,
      level: 2,
      maxXp: 150,
    },
  },
  {
    name: 'Level progression rounds the next XP threshold',
    initial: {
      xp: 200,
      level: 3,
      maxXp: 225,
    },
    expected: {
      xp: 0,
      level: 4,
      maxXp: 338,
    },
  },
  {
    name: 'Level progression respects the maximum XP threshold',
    initial: {
      xp: 799990,
      maxXp: 800000,
    },
    expected: {
      xp: 15,
      level: 2,
      maxXp: 1000000,
    },
  },
  {
    name: 'Card completion respects maximum progress counters',
    initial: {
      xp: 999990,
      maxXp: 1000000,
      level: 999,
      completedCount: 100000,
      'categoryCounts.Kitap': 10000,
      streakDays: 10000,
    },
    expected: {
      xp: 1000000,
      level: 999,
      maxXp: 1000000,
      completedCount: 100000,
      streakDays: 10000,
    },
  },
  {
    name: 'Legacy profile with missing categories can complete a card',
    initial: {
      categoryCounts: {
        Kitap: 2,
      },
      completedCount: 2,
    },
    expected: {
      xp: 25,
      completedCount: 3,
      categoryCounts: {
        ...createProfile('fixture').categoryCounts,
        Kitap: 3,
      },
    },
  },
  {
    name: 'Legacy profile without an activity date preserves its streak',
    initial: {
      lastActiveDate: '',
      streakDays: 5,
    },
    expected: {
      xp: 25,
      streakDays: 5,
    },
  },
];

for (const [index, scenario] of progressBoundaryScenarios.entries()) {
  test(scenario.name, async () => {
    const uid = `progress-boundary-${index}`;
    const card = createActivityCard('boundary-card');

    await seedProfile(uid);

    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');

    await env.withSecurityRulesDisabled(async (context) => {
      await updateDoc(doc(context.firestore(), 'users', uid), {
        lastActiveDate: today,
        ...scenario.initial,
        updatedAt: serverTimestamp(),
      });
    });

    const db = env.authenticatedContext(uid, {
      email_verified: true,
    }).firestore();

    const profileRef = doc(db, 'users', uid);
    const cardRef = doc(db, 'users', uid, 'savedCards', card.id);

    const result = await assertSucceeds(
      completeFirestoreCard(profileRef.firestore, uid, card)
    );

    assert.notEqual(result.outcome, null);

    const profile = await getDoc(profileRef);
    const savedCard = await getDoc(cardRef);
    const data = profile.data();

    assert.ok(data);

    for (const [key, value] of Object.entries(scenario.expected)) {
      assert.deepEqual(data[key], value, key);
    }

    assert.equal(data.lastCompletedCardId, card.id);
    assert.equal(data.lastActiveDate, today);
    assert.equal(savedCard.data()?.isCompleted, true);

    if (index === 3) {
      assert.equal(data.categoryCounts.Kitap, 10000);
    }
  });
}
