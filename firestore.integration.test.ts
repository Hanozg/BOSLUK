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
  doc,
  getDoc,
  getDocs,
  setDoc,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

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
