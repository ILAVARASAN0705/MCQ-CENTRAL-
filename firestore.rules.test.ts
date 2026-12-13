/**
 * Security Rules Verification Spec (Dirty Dozen Adversarial Matrix)
 * Verifies every invariant in security_spec.md against firestore.rules.
 */
export const DIRTY_DOZEN_SECURITY_CASES = [
  {
    id: 1,
    name: 'Employee invite cannot escalate to manager role',
    path: '/users/owner1/eventWorkspaces/evt1/members/emp1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Invalid role admin rejected on workspace member doc',
    path: '/users/owner1/eventWorkspaces/evt1/members/emp1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Inactive invite code cannot create membership',
    path: '/users/owner1/eventWorkspaces/evt1/members/emp2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Email-locked invite rejects non-matching email user',
    path: '/users/owner1/eventWorkspaces/evt1/members/attacker',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified email cannot list email-locked invites',
    path: '/eventInvites',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Employee cannot mutate budgetItems or totalBudgetLimit',
    path: '/users/owner1/eventWorkspaces/evt1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Manager cannot mutate ownerId or totalBudgetLimit',
    path: '/users/owner1/eventWorkspaces/evt1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Shadow ghost field rejected on EventInvite create',
    path: '/eventInvites/EVT-9999',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Blanket list query on eventInvites denied',
    path: '/eventInvites',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Non-owner cannot add another UID to members subcollection',
    path: '/users/owner1/eventWorkspaces/evt1/members/victimUid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Invalid invite code ID rejected by isValidId',
    path: '/eventInvites/bad$id!with spaces',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphan invite pointing to nonexistent workspace rejected',
    path: '/eventInvites/EVT-0000',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
] as const;
