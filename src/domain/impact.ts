import type { SeasonId, SportId, StateCode } from './catalog.ts';
import { byTime, fundedSpots } from './matching.ts';
import type { Cents } from './money.ts';
import { publicCount, publicTotal } from './privacy.ts';
import type { FundingRequest, Organization, State } from './types.ts';

/**
 * Where money and spots stand. "Verified" is only ever used for spots an admin has checked after
 * the season. A commitment is not impact, and neither is a payment.
 */
export type Stage = 'reserved' | 'paid' | 'verified';

export function stageOf(request: FundingRequest): Stage {
  if (request.status === 'verified') return 'verified';
  return request.status === 'paid' || request.status === 'reported' ? 'paid' : 'reserved';
}

export interface FundedProgram {
  request: FundingRequest;
  organization: Organization;
  stage: Stage;
  spots: number;
  verifiedSpots: number;
  amountCents: Cents;
}

export interface SponsorImpact {
  committedCents: Cents;
  /** Always adds up to `committedCents`. */
  money: { unmatched: Cents; reserved: Cents; paid: Cents; verified: Cents };
  spots: { reserved: number; paid: number; verified: number };
  programs: FundedProgram[];
}

export function sponsorImpact(state: State, sponsorId: string): SponsorImpact {
  const commitments = state.commitments.filter((c) => c.sponsorId === sponsorId);
  const commitmentIds = new Set(commitments.map((c) => c.id));
  const committedCents = commitments.reduce((sum, c) => sum + c.amountCents, 0);
  const money = { unmatched: committedCents, reserved: 0, paid: 0, verified: 0 };
  const spots = { reserved: 0, paid: 0, verified: 0 };
  const programs = new Map<string, FundedProgram>();

  for (const allocation of state.allocations) {
    if (!commitmentIds.has(allocation.commitmentId)) continue;
    const request = state.requests.find((r) => r.id === allocation.requestId)!;
    const stage = stageOf(request);
    const kept = allocation.amountCents - allocation.returnedCents;
    money[stage] += kept;
    money.unmatched -= kept;
    spots[stage] += stage === 'verified' ? (allocation.verifiedSpots ?? 0) : allocation.spots;

    const program = programs.get(request.id) ?? {
      request,
      organization: state.organizations.find((o) => o.id === request.organizationId)!,
      stage,
      spots: 0,
      verifiedSpots: 0,
      amountCents: 0,
    };
    program.spots += allocation.spots;
    program.verifiedSpots += allocation.verifiedSpots ?? 0;
    program.amountCents += kept;
    programs.set(request.id, program);
  }

  const newestFirst = [...programs.values()].sort(
    (a, b) => byTime(b.request.approvedAt!, a.request.approvedAt!) || byTime(a.request.id, b.request.id),
  );
  return { committedCents, money, spots, programs: newestFirst };
}

/** What anyone can see. Clubs are never named here, and small counts are withheld. */
export interface WidgetSummary {
  version: 1;
  key: string;
  sponsor: string;
  /** True for every number in V0.1. */
  simulated: true;
  committedCents: Cents;
  paidCents: Cents;
  /** Spots checked after the season. Leaves out any program whose own count is withheld. */
  verifiedSpots: number;
  /** False when `verifiedSpots` leaves something out. The label says "At least" or "Fewer than". */
  verifiedSpotsExact: boolean;
  verifiedSpotsLabel: string;
  /** Spots paid for, with the season still running or the count still to be checked. */
  awaitingSpots: number;
  programs: {
    sport: SportId;
    state: StateCode;
    season: SeasonId;
    stage: Stage;
    spots: number;
    /** Null when it is between 1 and 4. */
    verifiedSpots: number | null;
    verifiedSpotsLabel: string;
  }[];
  updatedAt: string | null;
}

export function widgetSummary(state: State, key: string): WidgetSummary | null {
  const sponsor = state.sponsors.find((s) => s.key === key);
  if (!sponsor) return null;
  const impact = sponsorImpact(state, sponsor.id);
  const verified = publicTotal(impact.programs.map((program) => program.verifiedSpots));
  return {
    version: 1,
    key: sponsor.key,
    sponsor: sponsor.name,
    simulated: true,
    committedCents: impact.committedCents,
    paidCents: impact.money.paid + impact.money.verified,
    verifiedSpots: verified.atLeast,
    verifiedSpotsExact: verified.isExact,
    verifiedSpotsLabel: verified.label,
    awaitingSpots: impact.spots.paid,
    programs: impact.programs.map((program) => {
      const count = publicCount(program.verifiedSpots);
      return {
        sport: program.request.sport,
        state: program.organization.state,
        season: program.request.season,
        stage: program.stage,
        spots: program.spots,
        verifiedSpots: count.count,
        verifiedSpotsLabel: count.label,
      };
    }),
    updatedAt: state.audit.at(-1)?.at ?? null,
  };
}

/**
 * What sponsors see before they fund anything: the need, not the club. A sponsor chooses a sport
 * and a place. It doesn't get to pick winners among clubs.
 */
export interface OpenNeed {
  requestId: string;
  sport: SportId;
  state: StateCode;
  season: SeasonId;
  spots: number;
  amountCents: Cents;
  acceptsGamblingMoney: boolean;
}

/** Approved requests that still need money, longest wait first. */
export function openNeeds(state: State): OpenNeed[] {
  return state.requests
    .filter((request) => request.status === 'approved')
    .sort((a, b) => byTime(a.approvedAt!, b.approvedAt!) || byTime(a.id, b.id))
    .map((request) => {
      const organization = state.organizations.find((o) => o.id === request.organizationId)!;
      const spots = request.spots - fundedSpots(state, request.id);
      return {
        requestId: request.id,
        sport: request.sport,
        state: organization.state,
        season: request.season,
        spots,
        amountCents: spots * request.costPerSpotCents,
        acceptsGamblingMoney: organization.acceptsGamblingMoney,
      };
    });
}
