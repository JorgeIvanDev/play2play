import { execute, type Command, type Context } from './commands.ts';
import { emptyState, type Actor, type State } from './types.ts';

/**
 * The demo's starting point. Every club, sponsor, town and dollar here is made up.
 *
 * It is built by running real commands, so the demo can't show a state the product couldn't
 * reach, and its ledger and audit log are as valid as any other.
 */

/** Two admins, because the person who approves a grant can't also release the money. */
export const ADMINS = {
  dana: { id: 'admin-dana', name: 'Dana', role: 'admin' },
  theo: { id: 'admin-theo', name: 'Theo', role: 'admin' },
} as const satisfies Record<string, Actor>;

/** The moment the demo opens on, used when a page is rendered ahead of time. */
export const DEMO_OPENS_AT = '2026-12-22T15:00:00.000Z';

export interface Step {
  actor: Actor;
  command: Command;
  now: string;
}

/** Builds the starting state, and optionally reports each step so tests can replay it. */
export function createDemoState(onStep?: (before: State, after: State, step: Step) => void): State {
  let state = emptyState();
  let count = 0;
  let clock = '';
  const newId = (prefix: string) => `${prefix}_${String(++count).padStart(3, '0')}`;
  const { dana, theo } = ADMINS;

  const run = (at: string, actor: Actor, command: Command): string => {
    const now = new Date(at).toISOString();
    if (now < clock) throw new Error(`Demo step at ${at} is out of order`);
    clock = now;
    const ctx: Context = { now, actor, newId };
    const result = execute(state, command, ctx);
    if (!result.ok) throw new Error(`Demo step failed at ${at}: ${result.problem.message}`);
    onStep?.(state, result.state, { actor, command, now });
    state = result.state;
    return result.createdId ?? '';
  };

  const newClub: Actor = { id: 'new', name: 'New club', role: 'organization' };
  const club = (id: string): Actor => ({
    id,
    name: state.organizations.find((o) => o.id === id)!.name,
    role: 'organization',
    memberOf: id,
  });
  const sponsor = (id: string): Actor => ({
    id,
    name: state.sponsors.find((s) => s.id === id)!.name,
    role: 'sponsor',
    memberOf: id,
  });

  // August. Sponsors join. Their platform fee is invoiced separately, never taken from a gift.
  const thimblewick = run('2026-08-03T14:00Z', dana, {
    type: 'sponsor.add',
    key: 'thimblewick',
    name: 'Thimblewick Games',
    category: 'games',
  });
  const larkspar = run('2026-08-03T14:10Z', dana, {
    type: 'sponsor.add',
    key: 'larkspar',
    name: 'Larkspar Sportsbook',
    category: 'gambling',
  });
  const moonquill = run('2026-08-03T14:20Z', dana, {
    type: 'sponsor.add',
    key: 'moonquill',
    name: 'Moonquill Cinemas',
    category: 'entertainment',
  });
  for (const sponsorId of [thimblewick, larkspar, moonquill]) {
    run('2026-08-04T15:00Z', theo, {
      type: 'fee.invoice',
      sponsorId,
      amountCents: 1_200_00,
      memo: 'Platform fee, 2026 season',
    });
  }
  run('2026-08-05T16:00Z', sponsor(thimblewick), {
    type: 'commitment.create',
    sponsorId: thimblewick,
    sport: 'soccer',
    state: 'IL',
    amountCents: 12_000_00,
  });
  run('2026-08-06T17:30Z', sponsor(larkspar), {
    type: 'commitment.create',
    sponsorId: larkspar,
    sport: 'any',
    state: 'NJ',
    amountCents: 15_000_00,
  });
  run('2026-08-07T18:00Z', sponsor(moonquill), {
    type: 'commitment.create',
    sponsorId: moonquill,
    sport: 'track',
    state: 'CO',
    amountCents: 6_000_00,
  });

  // Three clubs ask for the fall season.
  const marlow = run('2026-08-10T14:00Z', newClub, {
    type: 'org.register',
    name: 'Marlow Bay Soccer',
    kind: 'nonprofit',
    city: 'Marlow Bay',
    state: 'IL',
    sports: ['soccer'],
    coachesChecked: true,
    acceptsGamblingMoney: true,
  });
  const marlowFall = run('2026-08-10T14:12Z', club(marlow), {
    type: 'request.submit',
    organizationId: marlow,
    sport: 'soccer',
    season: 'fall-2026',
    spots: 40,
    costPerSpotCents: 150_00,
    covers: ['fees', 'uniform'],
  });
  run('2026-08-11T15:00Z', dana, { type: 'org.verify', organizationId: marlow });
  run('2026-08-11T15:05Z', dana, { type: 'request.approve', requestId: marlowFall });

  const ellery = run('2026-08-12T13:00Z', newClub, {
    type: 'org.register',
    name: 'Port Ellery Swim Club',
    kind: 'nonprofit',
    city: 'Port Ellery',
    state: 'NJ',
    sports: ['swimming'],
    coachesChecked: true,
    acceptsGamblingMoney: true,
  });
  const elleryFall = run('2026-08-12T13:20Z', club(ellery), {
    type: 'request.submit',
    organizationId: ellery,
    sport: 'swimming',
    season: 'fall-2026',
    spots: 45,
    costPerSpotCents: 180_00,
    covers: ['fees', 'equipment'],
  });
  run('2026-08-12T19:00Z', theo, { type: 'request.pay', requestId: marlowFall });
  run('2026-08-13T15:00Z', dana, { type: 'org.verify', organizationId: ellery });
  run('2026-08-13T15:10Z', dana, { type: 'request.approve', requestId: elleryFall });
  run('2026-08-14T19:00Z', theo, { type: 'request.pay', requestId: elleryFall });

  const cinder = run('2026-08-17T14:00Z', newClub, {
    type: 'org.register',
    name: 'Cinder Creek Track Club',
    kind: 'school',
    city: 'Cinder Creek',
    state: 'CO',
    sports: ['track'],
    coachesChecked: true,
    acceptsGamblingMoney: true,
  });
  const cinderFall = run('2026-08-17T14:15Z', club(cinder), {
    type: 'request.submit',
    organizationId: cinder,
    sport: 'track',
    season: 'fall-2026',
    spots: 50,
    costPerSpotCents: 90_00,
    covers: ['fees', 'travel'],
  });
  run('2026-08-18T15:00Z', theo, { type: 'org.verify', organizationId: cinder });
  run('2026-08-18T15:10Z', theo, { type: 'request.approve', requestId: cinderFall });
  run('2026-08-19T19:00Z', dana, { type: 'request.pay', requestId: cinderFall });

  // October. A club says no to gambling money, and a game studio funds it instead.
  run('2026-10-01T16:00Z', sponsor(thimblewick), {
    type: 'commitment.create',
    sponsorId: thimblewick,
    sport: 'any',
    state: 'MI',
    amountCents: 8_000_00,
  });
  const tamarack = run('2026-10-05T14:00Z', newClub, {
    type: 'org.register',
    name: 'Tamarack Flats Hoops',
    kind: 'nonprofit',
    city: 'Tamarack Flats',
    state: 'MI',
    sports: ['basketball'],
    coachesChecked: true,
    acceptsGamblingMoney: false,
  });
  const tamarackWinter = run('2026-10-05T14:20Z', club(tamarack), {
    type: 'request.submit',
    organizationId: tamarack,
    sport: 'basketball',
    season: 'winter-2026',
    spots: 30,
    costPerSpotCents: 120_00,
    covers: ['fees', 'uniform'],
  });
  run('2026-10-06T15:00Z', dana, { type: 'org.verify', organizationId: tamarack });
  run('2026-10-06T15:10Z', dana, { type: 'request.approve', requestId: tamarackWinter });
  run('2026-10-07T19:00Z', theo, { type: 'request.pay', requestId: tamarackWinter });

  const marlowWinter = run('2026-10-15T14:00Z', club(marlow), {
    type: 'request.submit',
    organizationId: marlow,
    sport: 'soccer',
    season: 'winter-2026',
    spots: 20,
    costPerSpotCents: 90_00,
    covers: ['fees'],
  });
  run('2026-10-19T15:00Z', dana, { type: 'request.approve', requestId: marlowWinter });
  run('2026-10-20T17:00Z', sponsor(larkspar), {
    type: 'commitment.create',
    sponsorId: larkspar,
    sport: 'any',
    state: 'OH',
    amountCents: 10_000_00,
  });
  run('2026-10-21T19:00Z', theo, { type: 'request.pay', requestId: marlowWinter });

  const halden = run('2026-10-26T14:00Z', newClub, {
    type: 'org.register',
    name: 'Halden Falls Flag Football',
    kind: 'public',
    city: 'Halden Falls',
    state: 'OH',
    sports: ['flag-football'],
    coachesChecked: true,
    acceptsGamblingMoney: true,
  });
  const haldenSpring = run('2026-10-26T14:25Z', club(halden), {
    type: 'request.submit',
    organizationId: halden,
    sport: 'flag-football',
    season: 'spring-2027',
    spots: 60,
    costPerSpotCents: 110_00,
    covers: ['fees', 'uniform', 'equipment'],
  });
  run('2026-10-28T15:00Z', theo, { type: 'org.verify', organizationId: halden });
  run('2026-10-28T15:10Z', theo, { type: 'request.approve', requestId: haldenSpring });

  // December. Fall ends, so clubs count, admins check, and money for empty spots comes back.
  const marlowSpring = run('2026-11-30T14:00Z', club(marlow), {
    type: 'request.submit',
    organizationId: marlow,
    sport: 'soccer',
    season: 'spring-2027',
    spots: 24,
    costPerSpotCents: 160_00,
    covers: ['fees', 'uniform', 'travel'],
  });
  run('2026-12-01T19:00Z', dana, { type: 'request.pay', requestId: haldenSpring });
  const juniper = run('2026-12-02T16:00Z', newClub, {
    type: 'org.register',
    name: 'Juniper Mesa Softball',
    kind: 'nonprofit',
    city: 'Juniper Mesa',
    state: 'AZ',
    sports: ['softball'],
    coachesChecked: true,
    acceptsGamblingMoney: true,
  });
  const juniperSpring = run('2026-12-02T16:20Z', club(juniper), {
    type: 'request.submit',
    organizationId: juniper,
    sport: 'softball',
    season: 'spring-2027',
    spots: 20,
    costPerSpotCents: 140_00,
    covers: ['fees', 'equipment'],
  });
  const wicklow = run('2026-12-03T16:00Z', newClub, {
    type: 'org.register',
    name: 'Wicklow Falls Volleyball',
    kind: 'school',
    city: 'Wicklow Falls',
    state: 'PA',
    sports: ['volleyball'],
    coachesChecked: true,
    acceptsGamblingMoney: false,
  });
  const wicklowSpring = run('2026-12-03T16:20Z', club(wicklow), {
    type: 'request.submit',
    organizationId: wicklow,
    sport: 'volleyball',
    season: 'spring-2027',
    spots: 36,
    costPerSpotCents: 130_00,
    covers: ['fees', 'uniform'],
  });
  run('2026-12-07T14:00Z', club(marlow), { type: 'report.submit', requestId: marlowFall, spotsFilled: 38 });
  run('2026-12-08T14:00Z', club(ellery), { type: 'report.submit', requestId: elleryFall, spotsFilled: 45 });
  run('2026-12-09T15:00Z', dana, { type: 'report.verify', requestId: marlowFall });
  run('2026-12-10T15:00Z', theo, { type: 'report.verify', requestId: elleryFall });
  run('2026-12-14T15:00Z', dana, { type: 'request.approve', requestId: marlowSpring });

  // Two approved clubs that no commitment reaches yet: what a sponsor can fund today.
  run('2026-12-15T15:00Z', theo, { type: 'org.verify', organizationId: juniper });
  run('2026-12-15T15:10Z', theo, { type: 'request.approve', requestId: juniperSpring });
  run('2026-12-16T15:00Z', dana, { type: 'org.verify', organizationId: wicklow });
  run('2026-12-16T15:10Z', dana, { type: 'request.approve', requestId: wicklowSpring });

  // And one of everything waiting for an admin.
  run('2026-12-18T14:00Z', club(ellery), {
    type: 'request.submit',
    organizationId: ellery,
    sport: 'swimming',
    season: 'summer-2027',
    spots: 30,
    costPerSpotCents: 175_00,
    covers: ['fees', 'equipment'],
  });
  run('2026-12-21T14:00Z', club(cinder), { type: 'report.submit', requestId: cinderFall, spotsFilled: 47 });
  const bramble = run('2026-12-21T16:00Z', newClub, {
    type: 'org.register',
    name: 'Bramble Hollow Tennis',
    kind: 'nonprofit',
    city: 'Bramble Hollow',
    state: 'IL',
    sports: ['tennis'],
    coachesChecked: true,
    acceptsGamblingMoney: true,
  });
  run('2026-12-21T16:15Z', club(bramble), {
    type: 'request.submit',
    organizationId: bramble,
    sport: 'tennis',
    season: 'spring-2027',
    spots: 16,
    costPerSpotCents: 125_00,
    covers: ['fees', 'equipment'],
  });

  return state;
}
