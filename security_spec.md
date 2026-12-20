# Security Specification — Studio Cep Cloud Sync

## Data Invariants
1. Every document under `/users/{userId}/notes/{noteId}` belongs exclusively to `userId` (`ownerId == request.auth.uid == userId`).
2. Every document under `/users/{userId}/meta/preferences` belongs exclusively to `userId` (`ownerId == request.auth.uid == userId`).
3. No PII (`email`, `phone`, `address`) is stored in Firestore. Profile display comes strictly from Firebase Auth.
4. Standard writes require a signed-in user with `request.auth.token.email_verified == true`.
5. Document IDs (`userId`, `noteId`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars).
6. Timestamps `createdAt` and `updatedAt` must equal `request.time`; `ownerId` and `createdAt` are immutable on update.
7. List queries on `/users/{userId}/notes` strictly require `isOwner(userId)` AND `resource.data.ownerId == request.auth.uid` (no blanket reads, no client delegation).
8. `chunks` is strictly bounded (`<= 100` entries, first element verified as `map` when non-empty).

## Dirty Dozen Adversarial Payloads
1. **Cross-user read**: User B attempts `get` on `/users/userA/notes/note1` -> `PERMISSION_DENIED`.
2. **Cross-user list**: User B attempts `list` on `/users/userA/notes` -> `PERMISSION_DENIED`.
3. **Owner spoofing on create**: User A creates note with `ownerId: "userB"` -> `PERMISSION_DENIED`.
4. **Owner mutation on update**: User A updates `ownerId` from `userA` to `userB` -> `PERMISSION_DENIED`.
5. **Ghost / shadow field**: User A creates note with extra field `isAdmin: true` -> `PERMISSION_DENIED` (`hasOnly`).
6. **Unverified email write**: User A with `email_verified: false` writes note -> `PERMISSION_DENIED`.
7. **ID poisoning**: User A writes `/users/userA/notes/../../evil` or 200-char ID -> `PERMISSION_DENIED` (`isValidId`).
8. **Spoofed timestamp**: User A sets `createdAt` or `updatedAt` to a past client date instead of `request.time` -> `PERMISSION_DENIED`.
9. **Immutable createdAt edit**: User A changes `createdAt` on update -> `PERMISSION_DENIED`.
10. **Oversized string / DoW**: User A sends `title` with 5,000 chars or `systemInstruction` with 50,000 chars -> `PERMISSION_DENIED`.
11. **Unbounded array**: User A sends `chunks` with 250 entries -> `PERMISSION_DENIED`.
12. **Invalid enum / value poisoning**: User A updates `colorId` to `"neon_hack"` or `thinkingLevel` to `"ultra"` -> `PERMISSION_DENIED`.
