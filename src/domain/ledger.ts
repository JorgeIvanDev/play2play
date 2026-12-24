import type { Book, EntryKind, LedgerEntry } from './types.ts';

/**
 * Two books that never touch. Scholarship money lives in one, PLAY2PLAY's own income in the other.
 * An entry belongs to exactly one book and can only name that book's accounts, so there is no way
 * to write "move $100 from scholarships to the business".
 */
export const BOOKS = {
  scholarship: ['sponsor_deposits', 'unmatched', 'reserved', 'paid_to_clubs'],
  operating: ['fees_invoiced', 'operating_cash'],
} as const;

type Account<B extends Book> = (typeof BOOKS)[B][number];

/** Accounts that money comes in from. They run negative by design; no other account may. */
const SOURCES = new Set<string>(['sponsor_deposits', 'fees_invoiced']);

export interface NewEntry<B extends Book> {
  id: string;
  at: string;
  book: B;
  kind: EntryKind;
  memo: string;
  commitmentId?: string;
  requestId?: string;
  lines: Partial<Record<Account<B>, number>>;
}

export function post<B extends Book>(ledger: LedgerEntry[], entry: NewEntry<B>): void {
  const lines = Object.entries(entry.lines).map(([account, amountCents]) => ({
    account,
    amountCents: amountCents as number,
  }));
  const next: LedgerEntry = {
    id: entry.id,
    at: entry.at,
    book: entry.book,
    kind: entry.kind,
    memo: entry.memo,
    commitmentId: entry.commitmentId ?? null,
    requestId: entry.requestId ?? null,
    lines,
  };
  // These are programming errors, not mistakes a person can make, so they throw.
  if (!isBalanced(next)) throw new Error(`Ledger entry ${next.id} does not balance`);
  if (!staysInItsBook(next)) throw new Error(`Ledger entry ${next.id} leaves its book`);
  ledger.push(next);
  for (const [account, balance] of Object.entries<number>(balances(ledger, entry.book))) {
    if (balance < 0 && !SOURCES.has(account)) throw new Error(`${account} would be overdrawn`);
  }
}

export function isBalanced(entry: LedgerEntry): boolean {
  return (
    entry.lines.length >= 2 &&
    entry.lines.every((line) => Number.isSafeInteger(line.amountCents) && line.amountCents !== 0) &&
    entry.lines.reduce((sum, line) => sum + line.amountCents, 0) === 0
  );
}

export function staysInItsBook(entry: LedgerEntry): boolean {
  const accounts: readonly string[] = BOOKS[entry.book] ?? [];
  return entry.lines.every((line) => accounts.includes(line.account));
}

export function balances<B extends Book>(ledger: LedgerEntry[], book: B): Record<Account<B>, number> {
  const totals = Object.fromEntries(BOOKS[book].map((account) => [account, 0])) as Record<string, number>;
  for (const entry of ledger) {
    if (entry.book !== book) continue;
    for (const line of entry.lines) totals[line.account] = (totals[line.account] ?? 0) + line.amountCents;
  }
  return totals as Record<Account<B>, number>;
}

export function isOverdrawn(ledger: LedgerEntry[]): boolean {
  return (Object.keys(BOOKS) as Book[]).some((book) =>
    Object.entries<number>(balances(ledger, book)).some(
      ([account, balance]) => balance < 0 && !SOURCES.has(account),
    ),
  );
}
