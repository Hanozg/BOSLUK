# BOŞLUK Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict PII Isolation**: `/users/{userId}` stores `email` and `location`; only the authenticated owner (`request.auth.uid == userId`) can `get`, `create`, or `update` their document. Global `list` on `/users` is strictly denied (`false`).
2. **Master Gate**: A document in `/users/{userId}/savedCards/{cardId}` can only be accessed or mutated if the parent `/users/{userId}` document exists and `request.auth.uid == userId`.
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `cardId`, and `createdAt` can never change after creation. `createdAt` and `updatedAt` must strictly equal `request.time`.
4. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
5. **Bounded Schema & Key Allowlisting**: No shadow/ghost keys allowed on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`). All strings have strict `.size()` caps and IDs match `^[a-zA-Z0-9_\-]+$`.
6. **Terminal Completion Protection**: Once a `SavedCard` has `isCompleted == true`, `isCompleted` and `completedAt` cannot be reverted to `false` or cleared; users may still toggle `isFavorite`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: Anonymous client attempts `get(/users/alice)`.
2. **Cross-User PII Read**: User `bob` attempts `get(/users/alice)` to steal `alice`'s email/location.
3. **User Enumeration**: Authenticated user attempts `list(/users)`.
4. **Identity Spoofing on Create**: User `bob` creates `/users/bob` with `uid: "alice"`.
5. **Shadow / Ghost Field Injection**: User `alice` creates `/users/alice` with extra field `isAdmin: true`.
6. **Unverified Email Write**: Authenticated user with `email_verified: false` tries to update `/users/alice`.
7. **Client-Forged Timestamp**: User `alice` creates `/users/alice` with `createdAt` in the past instead of `request.time`.
8. **Invalid Theme Value Poisoning**: User `alice` updates `theme` to `"NeonHacker999"` (outside allowlist).
9. **Resource Exhaustion / Oversized String**: User `alice` updates `username` with a 500-character string (`> 40`).
10. **Path Variable ID Poisoning**: User `alice` writes `/users/alice/savedCards/bad$id!@#` violating `^[a-zA-Z0-9_\-]+$`.
11. **Orphaned Subcollection Write**: User `charlie` writes `/users/charlie/savedCards/card_1` before `/users/charlie` exists.
12. **Terminal State Revert / Shadow Update**: User `alice` tries to revert `isCompleted: true` back to `false` or inject `xpBonus: 9999` on `/users/alice/savedCards/f_ak1`.
13. **Early Global Chat Delete**: User `bob` tries to delete `alice`'s fresh global chat message less than 10 minutes old.
14. **Self-Accepting Friend Request**: User `alice` creates `/friendships/alice__bob` with `status: "accepted"` or attempts to accept her own outgoing pending request.
15. **Third-Party Friendship Read/List**: User `charlie` attempts `get(/friendships/alice__bob)` or queries friendships without `array-contains` matching `charlie`.
16. **Unauthorized PM Thread Read/Write**: User `charlie` (or `bob` while status is still `pending`/`blocked`) attempts to read or create messages in `/friendships/alice__bob/messages/pm_1`.
