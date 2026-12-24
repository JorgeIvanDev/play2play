import { appendAudit } from './audit.ts';
import {
  COVERS,
  ORG_DECLINE_REASONS,
  ORG_KINDS,
  REPORT_RETURN_REASONS,
  REQUEST_DECLINE_REASONS,
  SPONSOR_CATEGORIES,
  SPORTS,
  STATES,
  has,
  openSeasons,
  seasonLabel,
  type CoverId,
  type OrgDeclineReason,
  type OrgKind,
  type ReportReturnReason,
  type RequestDeclineReason,
  type SeasonId,
  type SponsorCategory,
  type SportId,
  type StateCode,
} from './catalog.ts';
import { post } from './ledger.ts';
import { matchFunds } from './matching.ts';
import { formatMoney, isWholeDollars, type Cents } from './money.ts';
import { SMALLEST_PUBLIC_COUNT, problemWithName } from './privacy.ts';
import type { Actor, FundingRequest, Organization, State } from './types.ts';

/**
 * Every change to the product is one of these commands. The demo runs them in the browser; a
 * server will run the same ones and save the result with `apply_changes()` in the database.
 */
export type Command =
  | {
      type: 'org.register';
      name: string;
      kind: OrgKind;
      city: string;
      state: StateCode;
      sports: readonly SportId[];
      coachesChecked: boolean;
      acceptsGamblingMoney: boolean;
    }
  | { type: 'org.verify'; organizationId: string }
  | { type: 'org.decline'; organizationId: string; reason: OrgDeclineReason }
  | {
      type: 'request.submit';
      organizationId: string;
      sport: SportId;
      season: SeasonId;
      spots: number;
      costPerSpotCents: Cents;
      covers: readonly CoverId[];
    }
  | { type: 'request.approve'; requestId: string }
  | { type: 'request.decline'; requestId: string; reason: Exclude<RequestDeclineReason, 'club'> }
  | { type: 'request.pay'; requestId: string }
  | { type: 'report.submit'; requestId: string; spotsFilled: number }
  | { type: 'report.verify'; requestId: string }
  | { type: 'report.return'; requestId: string; reason: ReportReturnReason }
  | { type: 'sponsor.add'; key: string; name: string; category: SponsorCategory }
  | {
      type: 'commitment.create';
      sponsorId: string;
      sport: SportId | 'any';
      state: StateCode | 'any';
      amountCents: Cents;
    }
  | { type: 'fee.invoice'; sponsorId: string; amountCents: Cents; memo: string };

export interface Context {
  now: string;
  actor: Actor;
  newId: (prefix: string) => string;
}

export interface Problem {
  /** The form field to point at, when there is one. */
  field?: string;
  message: string;
}

export type Result = { ok: true; state: State; createdId: string | null } | { ok: false; problem: Problem };

export const LIMITS = {
  spots: { min: SMALLEST_PUBLIC_COUNT, max: 500 },
  costPerSpotCents: { min: 10_00, max: 1_500_00 },
  commitmentCents: { min: 500_00, max: 1_000_000_00 },
} as const;

/** A rule a person ran into. The message says what to do about it. */
class RuleError extends Error {
  field: string | undefined;
  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

function check(condition: unknown, message: string, field?: string): asserts condition {
  if (!condition) throw new RuleError(message, field);
}

/** Runs one command. Either the whole change happens or nothing does. */
export function execute(state: State, command: Command, ctx: Context): Result {
  const draft = structuredClone(state);
  try {
    const createdId = run(draft, command, ctx);
    return { ok: true, state: draft, createdId };
  } catch (error) {
    if (!(error instanceof RuleError)) throw error;
    const problem: Problem = { message: error.message };
    if (error.field) problem.field = error.field;
    return { ok: false, problem };
  }
}

function run(state: State, command: Command, ctx: Context): string | null {
  const { now, actor } = ctx;

  const log = (action: string, subject: string, detail: string) =>
    appendAudit(state.audit, {
      at: now,
      actorRole: actor.role,
      actorName: actor.name,
      action,
      subject,
      detail,
    });

  const adminOnly = () => check(actor.role === 'admin', 'Only a PLAY2PLAY admin can do that.');

  const memberOnly = (role: 'organization' | 'sponsor', id: string) =>
    check(actor.role === role && actor.memberOf === id, 'You can only do that for your own account.');

  const findOrganization = (id: string): Organization => {
    const organization = state.organizations.find((o) => o.id === id);
    check(organization, 'That club no longer exists.');
    return organization;
  };

  const findSponsor = (id: string) => {
    const sponsor = state.sponsors.find((s) => s.id === id);
    check(sponsor, 'That sponsor no longer exists.');
    return sponsor;
  };

  const findRequest = (id: string): FundingRequest => {
    const request = state.requests.find((r) => r.id === id);
    check(request, 'That request no longer exists.');
    return request;
  };

  const describe = (request: FundingRequest) =>
    `${request.spots} ${SPORTS[request.sport].toLowerCase()} spots for ${
      findOrganization(request.organizationId).name
    }, ${seasonLabel(request.season)}`;

  switch (command.type) {
    case 'org.register': {
      check(actor.role === 'organization' && !actor.memberOf, 'You already have a club.');
      const nameProblem = problemWithName(command.name, 'club name');
      check(!nameProblem, nameProblem ?? '', 'name');
      check(has(ORG_KINDS, command.kind), 'Choose what kind of club you are.', 'kind');
      check(command.sports.length > 0, 'Choose at least one sport.', 'sports');
      check(
        command.sports.every((sport) => has(SPORTS, sport)),
        'Choose sports from the list.',
        'sports',
      );
      const cityProblem = problemWithName(command.city, 'city');
      check(!cityProblem, cityProblem ?? '', 'city');
      check(has(STATES, command.state), 'Choose your state.', 'state');
      check(
        command.coachesChecked === true,
        'Every coach needs a background check before kids can be sponsored.',
        'coachesChecked',
      );
      check(
        typeof command.acceptsGamblingMoney === 'boolean',
        'Choose whether gambling companies can fund you.',
        'acceptsGamblingMoney',
      );
      const id = ctx.newId('org');
      const name = command.name.trim();
      state.organizations.push({
        id,
        name,
        kind: command.kind,
        city: command.city.trim(),
        state: command.state,
        sports: [...new Set(command.sports)],
        coachesChecked: true,
        acceptsGamblingMoney: command.acceptsGamblingMoney,
        status: 'pending',
        declineReason: null,
        createdAt: now,
        reviewedAt: null,
        reviewedBy: null,
      });
      appendAudit(state.audit, {
        at: now,
        actorRole: 'organization',
        actorName: name,
        action: 'organization.registered',
        subject: id,
        detail: `${name} registered in ${STATES[command.state]}.`,
      });
      return id;
    }

    case 'org.verify': {
      adminOnly();
      const organization = findOrganization(command.organizationId);
      check(organization.status === 'pending', 'This club has already been reviewed.');
      Object.assign(organization, { status: 'verified', reviewedAt: now, reviewedBy: actor.id });
      log('organization.verified', organization.id, `Verified ${organization.name}.`);
      return null;
    }

    case 'org.decline': {
      adminOnly();
      const organization = findOrganization(command.organizationId);
      check(organization.status === 'pending', 'This club has already been reviewed.');
      check(has(ORG_DECLINE_REASONS, command.reason), 'Choose a reason.', 'reason');
      Object.assign(organization, {
        status: 'declined',
        declineReason: command.reason,
        reviewedAt: now,
        reviewedBy: actor.id,
      });
      log(
        'organization.declined',
        organization.id,
        `Declined ${organization.name}. ${ORG_DECLINE_REASONS[command.reason]}`,
      );
      for (const request of state.requests) {
        if (request.organizationId !== organization.id || request.status !== 'submitted') continue;
        Object.assign(request, { status: 'declined', declineReason: 'club' });
        log('request.declined', request.id, `Declined ${describe(request)}. ${REQUEST_DECLINE_REASONS.club}`);
      }
      return null;
    }

    case 'request.submit': {
      const organization = findOrganization(command.organizationId);
      memberOnly('organization', organization.id);
      check(organization.status !== 'declined', "This club wasn't approved, so it can't ask for funding.");
      check(organization.sports.includes(command.sport), 'Choose one of your sports.', 'sport');
      check(openSeasons(now).includes(command.season), 'Choose a season that hasn’t started yet.', 'season');
      const { min, max } = LIMITS.spots;
      check(Number.isInteger(command.spots), 'Enter a whole number of spots.', 'spots');
      check(
        command.spots >= min,
        `Ask for at least ${min} spots. A smaller number could point to one child.`,
        'spots',
      );
      check(command.spots <= max, `Ask for ${max} spots or fewer. For more, send a second season.`, 'spots');
      const cost = LIMITS.costPerSpotCents;
      check(isWholeDollars(command.costPerSpotCents), 'Enter the cost in whole dollars.', 'cost');
      check(
        command.costPerSpotCents >= cost.min && command.costPerSpotCents <= cost.max,
        `Enter a cost per spot from ${formatMoney(cost.min)} to ${formatMoney(cost.max)}.`,
        'cost',
      );
      check(command.covers.length > 0, 'Choose what the money covers.', 'covers');
      check(
        command.covers.every((cover) => has(COVERS, cover)),
        'Choose from the list.',
        'covers',
      );
      check(
        !state.requests.some(
          (r) =>
            r.organizationId === organization.id &&
            r.sport === command.sport &&
            r.season === command.season &&
            r.status !== 'declined',
        ),
        `You already asked for ${SPORTS[command.sport].toLowerCase()} in ${seasonLabel(command.season)}.`,
        'season',
      );
      const request: FundingRequest = {
        id: ctx.newId('req'),
        organizationId: organization.id,
        sport: command.sport,
        season: command.season,
        spots: command.spots,
        costPerSpotCents: command.costPerSpotCents,
        covers: [...new Set(command.covers)],
        status: 'submitted',
        declineReason: null,
        submittedAt: now,
        approvedAt: null,
        approvedBy: null,
      };
      state.requests.push(request);
      log(
        'request.submitted',
        request.id,
        `Asked for ${describe(request)} (${formatMoney(request.spots * request.costPerSpotCents)}).`,
      );
      return request.id;
    }

    case 'request.approve': {
      adminOnly();
      const request = findRequest(command.requestId);
      check(request.status === 'submitted', 'This request has already been reviewed.');
      check(
        findOrganization(request.organizationId).status === 'verified',
        'Verify the club before you approve its request.',
      );
      Object.assign(request, { status: 'approved', approvedAt: now, approvedBy: actor.id });
      log('request.approved', request.id, `Approved ${describe(request)}.`);
      matchFunds(state, ctx);
      return null;
    }

    case 'request.decline': {
      adminOnly();
      const request = findRequest(command.requestId);
      check(request.status === 'submitted', 'This request has already been reviewed.');
      check(has(REQUEST_DECLINE_REASONS, command.reason), 'Choose a reason.', 'reason');
      Object.assign(request, { status: 'declined', declineReason: command.reason });
      log(
        'request.declined',
        request.id,
        `Declined ${describe(request)}. ${REQUEST_DECLINE_REASONS[command.reason]}`,
      );
      return null;
    }

    case 'request.pay': {
      adminOnly();
      const request = findRequest(command.requestId);
      check(request.status === 'funded', 'This request isn’t ready to be paid.');
      check(
        request.approvedBy !== actor.id,
        'You approved this grant, so someone else has to release the money.',
      );
      const organization = findOrganization(request.organizationId);
      const payoutId = ctx.newId('pay');
      const amountCents = request.spots * request.costPerSpotCents;
      state.payouts.push({
        id: payoutId,
        requestId: request.id,
        amountCents,
        approvedBy: request.approvedBy!,
        paidBy: actor.id,
        paidAt: now,
        simulated: true,
      });
      for (const allocation of state.allocations) {
        if (allocation.requestId !== request.id) continue;
        post(state.ledger, {
          id: ctx.newId('led'),
          at: now,
          book: 'scholarship',
          kind: 'payout',
          memo: `Simulated payment to ${organization.name}`,
          commitmentId: allocation.commitmentId,
          requestId: request.id,
          lines: { reserved: -allocation.amountCents, paid_to_clubs: allocation.amountCents },
        });
      }
      request.status = 'paid';
      log(
        'request.paid',
        request.id,
        `Released ${formatMoney(amountCents)} (simulated) for ${describe(request)}.`,
      );
      return payoutId;
    }

    case 'report.submit': {
      const request = findRequest(command.requestId);
      memberOnly('organization', request.organizationId);
      check(request.status === 'paid', 'This request isn’t waiting for a count.');
      check(
        Number.isInteger(command.spotsFilled) &&
          command.spotsFilled >= 0 &&
          command.spotsFilled <= request.spots,
        `Enter a number from 0 to ${request.spots}.`,
        'spotsFilled',
      );
      const id = ctx.newId('rep');
      state.reports.push({
        id,
        requestId: request.id,
        spotsFilled: command.spotsFilled,
        status: 'submitted',
        returnReason: null,
        submittedAt: now,
        reviewedAt: null,
        reviewedBy: null,
      });
      request.status = 'reported';
      log('report.submitted', request.id, `Counted ${command.spotsFilled} of ${describe(request)}.`);
      return id;
    }

    case 'report.verify': {
      adminOnly();
      const request = findRequest(command.requestId);
      check(request.status === 'reported', 'There is no count to check.');
      const report = state.reports.findLast((r) => r.requestId === request.id)!;
      Object.assign(report, { status: 'verified', reviewedAt: now, reviewedBy: actor.id });
      request.status = 'verified';

      // Filled spots are credited to the first money in. Money for empty spots goes back to the
      // fund, under the same commitment, ready for the next club.
      let uncredited = report.spotsFilled;
      let returnedCents = 0;
      for (const allocation of state.allocations) {
        if (allocation.requestId !== request.id) continue;
        allocation.verifiedSpots = Math.min(allocation.spots, uncredited);
        uncredited -= allocation.verifiedSpots;
        const back = (allocation.spots - allocation.verifiedSpots) * request.costPerSpotCents;
        if (back === 0) continue;
        allocation.returnedCents = back;
        returnedCents += back;
        post(state.ledger, {
          id: ctx.newId('led'),
          at: now,
          book: 'scholarship',
          kind: 'return',
          memo: `Unfilled spots returned by ${findOrganization(request.organizationId).name}`,
          commitmentId: allocation.commitmentId,
          requestId: request.id,
          lines: { paid_to_clubs: -back, unmatched: back },
        });
      }
      log(
        'report.verified',
        request.id,
        `Checked ${report.spotsFilled} of ${describe(request)}.` +
          (returnedCents > 0 ? ` ${formatMoney(returnedCents)} goes back to the scholarship fund.` : ''),
      );
      matchFunds(state, ctx);
      return null;
    }

    case 'report.return': {
      adminOnly();
      const request = findRequest(command.requestId);
      check(request.status === 'reported', 'There is no count to check.');
      check(has(REPORT_RETURN_REASONS, command.reason), 'Choose a reason.', 'reason');
      const report = state.reports.findLast((r) => r.requestId === request.id)!;
      Object.assign(report, {
        status: 'returned',
        returnReason: command.reason,
        reviewedAt: now,
        reviewedBy: actor.id,
      });
      request.status = 'paid';
      log(
        'report.returned',
        request.id,
        `Sent back the count for ${describe(request)}. ${REPORT_RETURN_REASONS[command.reason]}`,
      );
      return null;
    }

    case 'sponsor.add': {
      adminOnly();
      check(/^[a-z][a-z0-9-]{2,30}$/.test(command.key), 'Use lowercase letters, numbers and dashes.', 'key');
      check(!state.sponsors.some((s) => s.key === command.key), 'That address is taken.', 'key');
      check(has(SPONSOR_CATEGORIES, command.category), 'Choose a category.', 'category');
      const id = ctx.newId('spo');
      state.sponsors.push({
        id,
        key: command.key,
        name: command.name,
        category: command.category,
        createdAt: now,
      });
      log('sponsor.added', id, `Added ${command.name}.`);
      return id;
    }

    case 'commitment.create': {
      const sponsor = findSponsor(command.sponsorId);
      memberOnly('sponsor', sponsor.id);
      check(command.sport === 'any' || has(SPORTS, command.sport), 'Choose a sport.', 'sport');
      check(command.state === 'any' || has(STATES, command.state), 'Choose a place.', 'state');
      const { min, max } = LIMITS.commitmentCents;
      check(
        isWholeDollars(command.amountCents) && command.amountCents >= min && command.amountCents <= max,
        `Enter a whole-dollar amount from ${formatMoney(min)} to ${formatMoney(max)}.`,
        'amount',
      );
      const id = ctx.newId('com');
      const sport = command.sport === 'any' ? 'any sport' : SPORTS[command.sport].toLowerCase();
      const place = command.state === 'any' ? 'any state' : STATES[command.state];
      state.commitments.push({
        id,
        sponsorId: sponsor.id,
        sport: command.sport,
        state: command.state,
        amountCents: command.amountCents,
        createdAt: now,
      });
      post(state.ledger, {
        id: ctx.newId('led'),
        at: now,
        book: 'scholarship',
        kind: 'deposit',
        memo: `Simulated deposit from ${sponsor.name}`,
        commitmentId: id,
        lines: { sponsor_deposits: -command.amountCents, unmatched: command.amountCents },
      });
      log(
        'commitment.created',
        id,
        `Committed ${formatMoney(command.amountCents)} (simulated) to ${sport}, ${place}.`,
      );
      matchFunds(state, ctx);
      return id;
    }

    case 'fee.invoice': {
      adminOnly();
      const sponsor = findSponsor(command.sponsorId);
      check(isWholeDollars(command.amountCents) && command.amountCents > 0, 'Enter a whole-dollar amount.');
      const id = ctx.newId('led');
      post(state.ledger, {
        id,
        at: now,
        book: 'operating',
        kind: 'fee',
        memo: `${sponsor.name}: ${command.memo}`,
        lines: { fees_invoiced: -command.amountCents, operating_cash: command.amountCents },
      });
      log(
        'fee.invoiced',
        sponsor.id,
        `Invoiced ${sponsor.name} ${formatMoney(command.amountCents)} (simulated) for ${command.memo.toLowerCase()}.`,
      );
      return id;
    }
  }
}
