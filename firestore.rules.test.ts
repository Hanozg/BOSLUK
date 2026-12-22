/**
 * BOŞLUK Firestore Security Rules — Dirty Dozen Verification Specification
 * Run with Firebase Emulator Suite (@firebase/rules-unit-testing) to execute live assertions.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Read',
    operation: 'get',
    path: '/users/alice',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User PII Read',
    operation: 'get',
    path: '/users/alice',
    auth: { uid: 'bob', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'User Collection Enumeration',
    operation: 'list',
    path: '/users',
    auth: { uid: 'alice', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/users/bob',
    auth: { uid: 'bob', email_verified: true },
    payload: { uid: 'alice', username: 'Bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Ghost Field Injection',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'alice', username: 'Alice', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unverified Email Write',
    operation: 'update',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: false },
    payload: { theme: 'Siber Mavi' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-Forged Timestamp',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'alice', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Invalid Theme Value Poisoning',
    operation: 'update',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { theme: 'NeonHacker999' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized Username String',
    operation: 'update',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { username: 'A'.repeat(200) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: '/users/alice/savedCards/bad$id!@#',
    auth: { uid: 'alice', email_verified: true },
    payload: { ownerId: 'alice', cardId: 'bad$id!@#' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned Subcollection Write Without Parent User Doc',
    operation: 'create',
    path: '/users/charlie/savedCards/f_ak1',
    auth: { uid: 'charlie', email_verified: true },
    payload: { ownerId: 'charlie', cardId: 'f_ak1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Terminal Completion Revert Attempt',
    operation: 'update',
    path: '/users/alice/savedCards/f_ak1',
    auth: { uid: 'alice', email_verified: true },
    payload: { isCompleted: false, completedAt: '' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Delete Fresh Global Message Under 10 Minutes',
    operation: 'delete',
    path: '/communityMessages/msg_fresh_alice',
    auth: { uid: 'bob', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Create Pre-Accepted Friendship Request',
    operation: 'create',
    path: '/friendships/alice__bob',
    auth: { uid: 'alice', email_verified: true },
    payload: { pairId: 'alice__bob', users: ['alice', 'bob'], requesterUid: 'alice', recipientUid: 'bob', status: 'accepted' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Third-Party Read On Private Friendship',
    operation: 'get',
    path: '/friendships/alice__bob',
    auth: { uid: 'charlie', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 16,
    name: 'PM Message Write While Request Pending Or Non-Member',
    operation: 'create',
    path: '/friendships/alice__bob/messages/pm_1',
    auth: { uid: 'charlie', email_verified: true },
    payload: { pairId: 'alice__bob', messageId: 'pm_1', senderUid: 'charlie', text: 'Sneak in' },
    expected: 'PERMISSION_DENIED',
  },
];
