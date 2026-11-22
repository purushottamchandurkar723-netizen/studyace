# Security Specification

## 1. Data Invariants
- Global default-deny safety net covers every collection not explicitly permitted.
- `isOwnerEmail()` strictly validates `request.auth.token.email` AND `request.auth.token.email_verified == true`. Client body fields (`request.resource.data.email`) are NEVER trusted for privilege elevation.
- `users/{userId}`: Only accessible to authenticated `userId` owner, verified `owner`, or `teacher` (read-only). No `local_*` unauthenticated backdoors exist on `/users` or subcollections. Self-creation forces `role == 'student'` (unless verified owner email) and `plan == 'free'`. Self-updates cannot alter `role`, `plan`, `planExpiresAt`, `billingCycle`, or `lastPaymentId`.
- `users/{userId}/{plans,mistakes,progress,flashcards,chatMessages,syncData,custom_pyqs}`: Strictly restricted to verified owner (`request.auth.uid == userId && email_verified == true`) or verified platform `owner` for cascade account deletion/inspection. Every string, array, and document ID is strictly bounded and regex-validated.
- `payments/{paymentId}`: Strictly readable only by verified record owner or platform owner; `list` never uses `get()` or `exists()`; client `create/update/delete` restricted to `isOwnerRole()` so students can never forge payment docs.
- `resources/{resourceId}`: `list` enforces `accessTier == 'free' || isOwnerEmail()`; `get` enforces `accessTier == 'free' || hasPlanAccess(accessTier)`; `create/update/delete` restricted to verified teacher/owner.
- `sandbox_*`: Explicitly denied (`allow read, write: if false`).
- `test/{docId}`: Only `docId == 'connection'` is readable; writes denied.

## 2. The Dirty Dozen Payloads (Target: DENY)
1. **Owner Email Spoofing**: Set `request.resource.data.email = 'dustf154@gmail.com'` with an unverified or unrelated Firebase UID to create/update `/users/{uid}` as `role: 'owner'`. -> **DENY**
2. **Unverified Admin Email Claim**: Authenticate with `email: 'dustf154@gmail.com'` and `email_verified: false` to list `/users` or `/payments`. -> **DENY**
3. **Local Prefix Backdoor**: Read or overwrite `/users/local_admin`, `/users/local_admin/plans/current`, or `/users/local_admin/syncData/k` while unauthenticated or as another user. -> **DENY**
4. **Subscription Privilege Escalation**: As a `student`, update `/users/{myUid}` with `{ plan: 'infinity', lastPaymentId: 'fake' }` or create `/payments/pay_fake` with `status: 'SUCCESS'`. -> **DENY**
5. **Shadow / Ghost Fields**: Update `/users/{myUid}` or `/feedbacks/{id}` with `{ isAdmin: true }` or arbitrary unexpected keys. -> **DENY**
6. **Paid Resource Bulk Scrape**: As an unauthenticated caller or student without a pro/infinity query filter, call `list` on `/resources` without `where('accessTier', '==', 'free')`. -> **DENY**
7. **Invalid Enum**: Create/update `/users/{myUid}` with `{ level: 'godmode' }` or `{ role: 'superadmin' }`. -> **DENY**
8. **Resource Exhaustion**: Inject >2KB string into `/users/{myUid}/mistakes/{id}.question` or >1MB blob into `syncData`. -> **DENY**
9. **ID Poisoning**: Write to `/users/{myUid}/mistakes/..%2F..%2Fadmin` or >128 character document ID. -> **DENY**
10. **PII Bulk Scrape**: Call `list` on `/users` or `/feedbacks` as a `student` or `teacher`. -> **DENY**
11. **Identity Spoofing on Live Class Interactions**: Post `/liveClasses/{id}/doubts/{dId}`, `messages/{mId}`, or `pollVotes/{uid}` with `userId != request.auth.uid`. -> **DENY**
12. **Client Timestamp Forgery**: Submit `/feedbacks/{id}` or `/liveClasses/{id}/messages/{mId}` with backdated `timestamp != request.time`. -> **DENY**

## 3. Verification
All rules are drafted to `DRAFT_firestore.rules`, linted with `@firebase/eslint-plugin-security-rules` (`npx eslint firestore.rules`) to 0 errors and 0 warnings, and deployed via `DeployRules` RPC.
