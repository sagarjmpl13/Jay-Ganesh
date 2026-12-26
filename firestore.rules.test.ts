/**
 * Security Rule Verification Scenarios (Dirty Dozen Specification)
 * Reference test suite documenting expected PERMISSION_DENIED outcomes
 * for adversarial payloads against firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated read/write on electrical_purchase', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email spoofing bootstrapped admin email', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Self-role escalation creating user doc with role=admin', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow update injecting ghost field into electrical_purchase', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Identity spoofing setting createdByUid != auth.uid', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Staff user approving own pending expense', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'ID poisoning with invalid characters or >128 length', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Client-forged createdAt timestamp != request.time', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Mutating immutable createdByUid on update', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'PII scrape listing /users collection as staff', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Staff user deleting master vehicle record', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Value poisoning with invalid type or negative amount', expected: 'PERMISSION_DENIED' },
];
