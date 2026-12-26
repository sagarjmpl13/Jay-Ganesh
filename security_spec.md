# Security Specification: Company Kharcha Manager - 3 in 1

## 1. Data Invariants
1. **Verified Authentication Required**: Every database read/write (except the `/test/connection` health check) requires a verified Firebase Auth user (`email_verified == true` or `phone_number != null`).
2. **RBAC Anti-Escalation**: Non-admin users registering in `/users/{userId}` can only assign `role: 'staff'` and must set `uid == request.auth.uid`. Only the bootstrapped admin (`sagarjmpl13@gmail.com`) or an existing Admin can promote/update roles.
3. **Immutable Ownership & Timestamps**: `createdByUid` and `createdAt` (`request.time` on create) cannot be altered on updates.
4. **Terminal Status Locking**: Once an expense (`electrical_purchase`, `fuel_expenses`, `office_it_stock`) reaches `Approved` or `Rejected`, non-admin/non-manager users cannot mutate it.
5. **Strict Key & Size Bounds**: Every collection enforces `keys().hasAll(...)` + `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and `.size()` bounds on every string.
6. **PII Isolation**: User email and phone numbers reside strictly in `/users/{userId}` where `get` is restricted to owner or Admin and `list` is restricted to Admin.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write on `/electrical_purchase/p1` -> `PERMISSION_DENIED`
2. Unverified email spoof claiming `sagarjmpl13@gmail.com` with `email_verified: false` -> `PERMISSION_DENIED`
3. Self-role escalation creating `/users/{uid}` with `role: 'admin'` by non-admin -> `PERMISSION_DENIED`
4. Shadow update adding `isAdmin: true` ghost field to `/electrical_purchase/p1` -> `PERMISSION_DENIED`
5. Identity spoofing creating `/fuel_expenses/f1` with `createdByUid: 'otherUser'` -> `PERMISSION_DENIED`
6. Staff user attempting to approve their own `/electrical_purchase/p1` (`status: 'Approved'`) -> `PERMISSION_DENIED`
7. Oversized 1MB ID poisoning in document path `/vehicles/{200-char-id}` -> `PERMISSION_DENIED`
8. Client-forged `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
9. Mutating immutable `createdByUid` on `/office_it_stock/s1` -> `PERMISSION_DENIED`
10. PII scrape calling `getDocs` on `/users` as a `staff` user -> `PERMISSION_DENIED`
11. Staff user deleting a company vehicle in `/vehicles/v1` -> `PERMISSION_DENIED`
12. Value poisoning writing `quantity: "not-a-number"` or negative `totalAmount` -> `PERMISSION_DENIED`
