import type { State } from './types.ts';

/**
 * Turns "state before" and "state after" into the rows a database has to write. Commands stay
 * pure, and there is one place that knows how our lists map to tables.
 */

type Row = Record<string, unknown>;

/** List in `State` to table in the database. Ledger lines get a table of their own. */
export const TABLES = {
  organizations: 'organizations',
  sponsors: 'sponsors',
  requests: 'requests',
  commitments: 'commitments',
  allocations: 'allocations',
  payouts: 'payouts',
  reports: 'reports',
  ledger: 'ledger_entries',
  audit: 'audit_log',
} as const satisfies Record<keyof State, string>;

export interface Changes {
  /** The last audit record this change was based on. The database refuses it if that moved on. */
  expectedSeq: number;
  rows: Record<string, Row[]>;
}

const snakeCase = (key: string) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

export function toRow(record: object): Row {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [snakeCase(key), value]));
}

export function changesBetween(before: State, after: State): Changes {
  const rows: Changes['rows'] = {};
  for (const list of Object.keys(TABLES) as (keyof State)[]) {
    const known = new Map(before[list].map((record) => [idOf(record), JSON.stringify(record)]));
    const changed = after[list].filter((record) => known.get(idOf(record)) !== JSON.stringify(record));
    if (changed.length === 0) continue;
    rows[TABLES[list]] = changed.map((record) => {
      const { lines: _, ...row } = toRow(record);
      return row;
    });
  }
  const entries = after.ledger.slice(before.ledger.length);
  if (entries.length > 0) {
    rows.ledger_lines = entries.flatMap((entry) =>
      entry.lines.map((line) => ({ entry_id: entry.id, book: entry.book, ...toRow(line) })),
    );
  }
  return { expectedSeq: before.audit.at(-1)?.seq ?? 0, rows };
}

function idOf(record: object): unknown {
  return 'id' in record ? record.id : (record as { seq: number }).seq;
}
