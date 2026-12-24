import { sha256Hex } from './sha256.ts';
import type { AuditRecord } from './types.ts';

export const FIRST_HASH = '0'.repeat(64);

/**
 * The exact text that gets hashed. Every field is written as "<bytes>:<value>," so no value can
 * run into the next one. `audit_payload()` in the database builds the same text.
 */
export function auditPayload(record: Omit<AuditRecord, 'hash'>): string {
  const encoder = new TextEncoder();
  return [
    record.prevHash,
    String(record.seq),
    record.at,
    record.actorRole,
    record.actorName,
    record.action,
    record.subject,
    record.detail,
  ]
    .map((value) => `${encoder.encode(value).length}:${value},`)
    .join('');
}

export function appendAudit(log: AuditRecord[], entry: Omit<AuditRecord, 'seq' | 'prevHash' | 'hash'>): void {
  const last = log.at(-1);
  const record = { ...entry, seq: (last?.seq ?? 0) + 1, prevHash: last?.hash ?? FIRST_HASH };
  log.push({ ...record, hash: sha256Hex(auditPayload(record)) });
}

/** Returns the number of the first record that was changed, removed or reordered, or null. */
export function findTampering(log: AuditRecord[]): number | null {
  let prevHash = FIRST_HASH;
  for (const [index, record] of log.entries()) {
    const intact =
      record.seq === index + 1 &&
      record.prevHash === prevHash &&
      record.hash === sha256Hex(auditPayload(record));
    if (!intact) return index + 1;
    prevHash = record.hash;
  }
  return null;
}
