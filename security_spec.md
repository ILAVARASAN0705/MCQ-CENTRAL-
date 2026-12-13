# Security Specification — WeSphere Event Management RBAC & Cloud Sync

## 1. Data Invariants
1. **Master Gate Membership**: Access to `/users/{ownerId}/eventWorkspaces/{eventId}` by non-owners strictly requires an existing membership document at `/users/{ownerId}/eventWorkspaces/{eventId}/members/{request.auth.uid}`. Deleting that membership document immediately revokes all access.
2. **Tiered Role Write Scope**:
   - **Owner / App Admin**: Full CRUD on their workspace, members, and invites.
   - **Manager (`role == 'manager'`)**: Can read the shared workspace and update ONLY operational keys (`tasks`, `assignedTasks`, `projects`, `garageTools`, `sessions`, `subEvents`, `chatNotes`, `teamMembers`, `updatedAt`). Cannot modify `budgetItems`, `totalBudgetLimit`, `venues`, `ownerId`, `id`, or delete the workspace.
   - **Employee (`role == 'employee'`)**: Can read the shared workspace and update ONLY field-execution keys (`tasks`, `garageTools`, `teamMembers`, `chatNotes`, `updatedAt`). Cannot modify `budgetItems`, `projects`, `venues`, `guests`, `sessions`, `subEvents`, `ownerId`, or delete the workspace.
3. **Anti-Escalation Invite Verification**: A user joining via `/members/{memberUid}` MUST present an active `/eventInvites/{inviteCode}` whose `ownerId`, `eventId`, and `role` exactly match the membership record, and if `invitedEmail != ''`, the joining user's verified token email MUST match `invitedEmail`.
4. **No Blanket Invite Scraping**: `allow list` on `/eventInvites` strictly evaluates `resource.data.ownerId == request.auth.uid` OR `(request.auth.token.email_verified == true && resource.data.invitedEmail == request.auth.token.email)`.
5. **Path Hardening & Bounded Payloads**: Single-doc operations validate IDs with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128`), and every string and list has explicit maximum bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Role Escalation on Join**: Employee invite (`role: 'employee'`) used to write `/members/{uid}` with `role: 'manager'`.
2. **Admin Role Injection**: User attempts to write `/members/{uid}` with `role: 'admin'`.
3. **Revoked Invite Reuse**: User attempts to join using an invite where `active: false`.
4. **Email-Locked Invite Hijack**: User B attempts to claim an invite with `invitedEmail: 'manager@company.com'`.
5. **Unverified Email Spoof**: Unverified account (`email_verified: false`) attempts to list or claim an email-locked invite.
6. **Employee Budget Tampering**: Verified employee updates `budgetItems` or `totalBudgetLimit` on a shared workspace.
7. **Manager Ownership Hijack**: Verified manager attempts to overwrite `ownerId` or `venues` on a shared workspace.
8. **Shadow Field Injection**: Member or owner adds ghost field `isSuperAdmin: true` to `/eventWorkspaces/{eventId}` or `/eventInvites/{code}`.
9. **Blanket Invite Scraping**: Non-owner calls `getDocs(collection(db, 'eventInvites'))` without matching `ownerId` or verified `invitedEmail`.
10. **Cross-Tenant Member Creation**: Non-owner tries to add another user (`uid != request.auth.uid`) to someone else's `/members/{otherUid}`.
11. **ID Poisoning**: Creating `/eventInvites/{1.5KB_junk_id}` with invalid characters or length > 32.
12. **Orphan Invite Creation**: Attacker creates an invite pointing to a non-existent `eventId` they do not own.
