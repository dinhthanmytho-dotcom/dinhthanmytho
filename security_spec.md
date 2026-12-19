# Security Specification — Đình Thần Mỹ Thọ

## 1. Data Invariants
1. **PII Isolation**: Staff emails (`staff_accounts`, `staff_invites`) and community submitter contacts (`community_submissions`) are never readable by public visitors or unauthorized users.
2. **Role Integrity**: Only `super_admin` (bootstrapped via verified `dinhthanmytho@gmail.com`) can assign roles, lock/unlock staff accounts, modify role permissions, or create backup logs. Users cannot self-assign `super_admin` or escalate their own role.
3. **Publication Gate**: Public visitors (`list` and `get`) may only read records explicitly marked published (`status == 'published'` or `isPublished == true` and `storageZone == 'public'`). Draft, pending-review, hidden, or archived records are readable only by active staff.
4. **Community Contribution Gate**: Unauthenticated community visitors can create `community_submissions` solely with `status == 'pending_review'`, strict field length bounds, and server timestamps (`request.time`). They cannot read, list, edit, or delete submissions.
5. **Immutable Audit Trail**: `activity_logs` records are append-only (`create` only by active staff matching `actorUid == request.auth.uid`), with `update` and `delete` strictly denied.
6. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and all `createdAt`/`updatedAt` timestamps are validated against `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated `get` or `list` on `/staff_accounts` -> `PERMISSION_DENIED`.
2. Unauthenticated `list` on `/community_submissions` -> `PERMISSION_DENIED`.
3. Community submission created directly with `status: "approved"` -> `PERMISSION_DENIED`.
4. Community submission created with unverified extra ghost field `isVerified: true` -> `PERMISSION_DENIED`.
5. Non-admin staff member updating own `/staff_accounts/{uid}` `role` to `"super_admin"` -> `PERMISSION_DENIED`.
6. Unverified email (`email_verified: false`) attempting admin mutation -> `PERMISSION_DENIED`.
7. Locked staff account (`status: "locked"`) attempting to create or update an article -> `PERMISSION_DENIED`.
8. Contributor attempting to create an article directly with `status: "published"` -> `PERMISSION_DENIED`.
9. Public visitor querying unpublished/draft `articles` -> `PERMISSION_DENIED`.
10. Document ID exceeding 128 characters or containing `/` / `.` -> `PERMISSION_DENIED`.
11. Mutating `createdAt` or `authorUid` during article `update` -> `PERMISSION_DENIED`.
12. Deleting or modifying an immutable `/activity_logs/{logId}` entry -> `PERMISSION_DENIED`.
