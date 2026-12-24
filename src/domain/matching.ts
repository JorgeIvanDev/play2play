import { appendAudit } from './audit.ts';
import { SPORTS, seasonLabel } from './catalog.ts';
import { post } from './ledger.ts';
import { formatMoney, type Cents } from './money.ts';
import type { Commitment, FundingRequest, Organization, Sponsor, State } from './types.ts';

export interface MatchContext {
  now: string;
  newId: (prefix: string) => string;
}

export function canFund(
  commitment: Commitment,
  sponsor: Sponsor,
  request: Pick<FundingRequest, 'sport'>,
  organization: Pick<Organization, 'state' | 'acceptsGamblingMoney'>,
): boolean {
  return (
    (commitment.sport === 'any' || commitment.sport === request.sport) &&
    (commitment.state === 'any' || commitment.state === organization.state) &&
    (sponsor.category !== 'gambling' || organization.acceptsGamblingMoney)
  );
}

/** What is left of a commitment: its amount, less what is set aside or spent, plus returns. */
export function remaining(state: State, commitment: Commitment): Cents {
  return state.allocations
    .filter((allocation) => allocation.commitmentId === commitment.id)
    .reduce((left, a) => left - a.amountCents + a.returnedCents, commitment.amountCents);
}

export function fundedSpots(state: State, requestId: string): number {
  return state.allocations
    .filter((allocation) => allocation.requestId === requestId)
    .reduce((sum, allocation) => sum + allocation.spots, 0);
}

const specificity = (c: Commitment) => Number(c.sport !== 'any') + Number(c.state !== 'any');

/** Plain character order, the same as the database's "C" collation. */
export const byTime = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Sets money aside for approved requests. Runs after anything that could create a match.
 *
 * - Clubs are served in the order they were approved.
 * - The most restricted money is used first, which keeps flexible money free for clubs that
 *   nothing else can reach.
 * - Money moves in whole spots. There is no such thing as 0.6 of a kid on a team.
 */
export function matchFunds(state: State, ctx: MatchContext): void {
  const waiting = state.requests
    .filter((request) => request.status === 'approved')
    .sort((a, b) => byTime(a.approvedAt!, b.approvedAt!) || byTime(a.id, b.id));

  for (const request of waiting) {
    const organization = state.organizations.find((o) => o.id === request.organizationId)!;
    const commitments = state.commitments
      .filter((commitment) => {
        const sponsor = state.sponsors.find((s) => s.id === commitment.sponsorId)!;
        return canFund(commitment, sponsor, request, organization);
      })
      .sort(
        (a, b) => specificity(b) - specificity(a) || byTime(a.createdAt, b.createdAt) || byTime(a.id, b.id),
      );

    for (const commitment of commitments) {
      const needed = request.spots - fundedSpots(state, request.id);
      const affordable = Math.floor(remaining(state, commitment) / request.costPerSpotCents);
      const spots = Math.min(needed, affordable);
      if (spots <= 0) continue;

      const amountCents = spots * request.costPerSpotCents;
      const sponsor = state.sponsors.find((s) => s.id === commitment.sponsorId)!;
      const what = `${spots} ${SPORTS[request.sport].toLowerCase()} spots, ${seasonLabel(request.season)}`;
      state.allocations.push({
        id: ctx.newId('alc'),
        commitmentId: commitment.id,
        requestId: request.id,
        spots,
        amountCents,
        verifiedSpots: null,
        returnedCents: 0,
        createdAt: ctx.now,
      });
      post(state.ledger, {
        id: ctx.newId('led'),
        at: ctx.now,
        book: 'scholarship',
        kind: 'reserve',
        memo: `${sponsor.name} to ${organization.name}: ${what}`,
        commitmentId: commitment.id,
        requestId: request.id,
        lines: { unmatched: -amountCents, reserved: amountCents },
      });
      appendAudit(state.audit, {
        at: ctx.now,
        actorRole: 'system',
        actorName: 'Matching',
        action: 'funds.reserved',
        subject: request.id,
        detail: `Set aside ${formatMoney(amountCents)} from ${sponsor.name} for ${organization.name}: ${what}.`,
      });
    }

    if (fundedSpots(state, request.id) === request.spots) request.status = 'funded';
  }
}
