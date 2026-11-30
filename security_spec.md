# Firestore Security Specification — Samadhan RootCause

## 1. Data Invariants
1. **Default-Deny Catch-All**: All unspecified document paths deny reads and writes.
2. **Verified Owner Isolation**: Only authenticated, email-verified users (`request.auth != null && request.auth.token.email_verified == true`) can read or write inside `/users/{userId}/...` where `request.auth.uid == userId`.
3. **PII Isolation**: Officer email and display name live strictly in `/users/{userId}/private/profile` with zero public or cross-user read access.
4. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot be modified after document creation; `createdAt` and `updatedAt` must match `request.time`.
5. **Path ID & Payload Bounds**: Document IDs (`userId`, `noteId`, `bookmarkId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars; all string fields have strict `.size()` upper bounds.
6. **Zero Shadow Fields**: `create` enforces exact `hasAll` + `hasOnly` key allowlists; `update` enforces `affectedKeys().hasOnly(...)` paired with the full `isValid...()` helper.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: Unauthenticated client requests `get(/users/uidA/private/profile)`.
2. **Cross-User PII Snooping**: Authenticated `uidB` requests `get(/users/uidA/private/profile)`.
3. **Unverified Email Write**: Authenticated `uidA` with `email_verified: false` attempts `create(/users/uidA/notes/note1)`.
4. **Identity Spoofing on Create**: `uidA` attempts `create(/users/uidA/notes/note1)` with `{ uid: "uidB", ... }`.
5. **Shadow Ghost Field Injection**: `uidA` attempts `create(/users/uidA/private/profile)` with extra `{ isAdmin: true }`.
6. **Role Escalation / Ghost Field on Update**: `uidA` attempts `update(/users/uidA/private/profile)` adding `{ permissions: ["super"] }`.
7. **ID Poisoning Attack**: `uidA` attempts `create(/users/uidA/notes/bad..id$1500chars)` violating `isValidId()`.
8. **Client-Spoofed Timestamp**: `uidA` sends `{ createdAt: "2020-01-01T00:00:00Z" }` instead of `request.time`.
9. **Immortal Field Mutation**: `uidA` updates `note1` trying to change `createdAt` or `uid`.
10. **Oversized Note Denial-of-Wallet**: `uidA` writes a `noteText` exceeding 1,200 characters.
11. **Invalid Enum Poisoning**: `uidA` writes bookmark with `viewType: "admin_override"`.
12. **Blanket Cross-User List Scraping**: `uidB` attempts `list(/users/uidA/notes)` expecting cross-tenant documents.
