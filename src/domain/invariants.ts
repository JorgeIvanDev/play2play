import { findTampering } from './audit.ts';
import { balances, isBalanced, isOverdrawn, staysInItsBook } from './ledger.ts';
import { fundedSpots, remaining } from './matching.ts';
import { sponsorImpact } from './impact.ts';
import type { State } from './types.ts';

export interface Check {
  id: string;
  label: string;
  ok: boolean;
}

/** The promises the product makes about money. Shown to admins and checked in every test. */
export function checkBooks(state: State): Check[] {
  const fund = balances(state.ledger, 'scholarship');
  const committed = state.commitments.reduce((sum, c) => sum + c.amountCents, 0);
  const impacts = state.sponsors.map((sponsor) => sponsorImpact(state, sponsor.id));
  const total = (stage: 'unmatched' | 'reserved' | 'paid' | 'verified') =>
    impacts.reduce((sum, impact) => sum + impact.money[stage], 0);

  return [
    {
      id: 'separate',
      label: 'Scholarship money and business money have never mixed',
      ok: state.ledger.every(staysInItsBook),
    },
    {
      id: 'balanced',
      label: 'Every entry balances, and no account is overdrawn',
      ok: state.ledger.every(isBalanced) && !isOverdrawn(state.ledger),
    },
    {
      id: 'traceable',
      label: 'Every dollar committed is waiting, set aside or paid to a club',
      ok:
        -fund.sponsor_deposits === committed &&
        fund.unmatched === total('unmatched') &&
        fund.reserved === total('reserved') &&
        fund.paid_to_clubs === total('paid') + total('verified') &&
        state.commitments.every((commitment) => remaining(state, commitment) >= 0),
    },
    {
      id: 'approved',
      label: 'No club was given more than its approved request',
      ok: state.requests.every((request) => fundedSpots(state, request.id) <= request.spots),
    },
    {
      id: 'two-people',
      label: 'A different person approved and paid every grant',
      ok: state.payouts.every((payout) => payout.approvedBy !== payout.paidBy),
    },
    {
      id: 'audit',
      label: 'The audit log is complete and unchanged',
      ok: findTampering(state.audit) === null,
    },
  ];
}
