import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkBooks } from '../../src/domain/invariants.ts';
import { World, dana, theo, visitor } from './helpers.ts';

const allPass = (world: World) =>
  assert.deepEqual(
    checkBooks(world.state).filter((check) => !check.ok),
    [],
  );

test('a gift goes from commitment to checked spots', () => {
  const world = new World();
  const sponsor = world.sponsor('acme');
  const club = world.club();
  const requestId = world.ask(club, { spots: 24, costPerSpotCents: 160_00 });
  world.commit(sponsor, 5_000_00);
  assert.equal(world.request(requestId).status, 'submitted', 'nothing is set aside before approval');

  world.ok(dana, { type: 'request.approve', requestId });
  assert.equal(world.request(requestId).status, 'funded');
  world.ok(theo, { type: 'request.pay', requestId });
  world.ok(club, { type: 'report.submit', requestId, spotsFilled: 22 });
  world.ok(theo, { type: 'report.verify', requestId });

  const [allocation] = world.state.allocations;
  assert.equal(world.request(requestId).status, 'verified');
  assert.equal(allocation!.verifiedSpots, 22);
  assert.equal(allocation!.returnedCents, 2 * 160_00);
  allPass(world);
});

test('registering needs a real name, a place, a sport and checked coaches', () => {
  const world = new World();
  const valid = {
    type: 'org.register',
    name: 'Test Club',
    kind: 'nonprofit',
    city: 'Testville',
    state: 'IL',
    sports: ['soccer'],
    coachesChecked: true,
    acceptsGamblingMoney: false,
  } as const;
  world.fails(visitor, { ...valid, name: ' ' }, /Enter your club name/, 'name');
  world.fails(visitor, { ...valid, city: 'x@y.com' }, /without an email/, 'city');
  world.fails(visitor, { ...valid, sports: [] }, /at least one sport/, 'sports');
  world.fails(visitor, { ...valid, coachesChecked: false }, /background check/, 'coachesChecked');
  // @ts-expect-error A state that doesn't exist
  world.fails(visitor, { ...valid, state: 'ZZ' }, /Choose your state/, 'state');
  // @ts-expect-error A key that exists on every object but isn't a state
  world.fails(visitor, { ...valid, state: 'constructor' }, /Choose your state/, 'state');
});

test('a request is checked field by field', () => {
  const world = new World();
  const club = world.club();
  const valid = {
    type: 'request.submit',
    organizationId: club.id,
    sport: 'soccer',
    season: 'spring-2027',
    spots: 10,
    costPerSpotCents: 100_00,
    covers: ['fees'],
  } as const;
  world.fails(club, { ...valid, spots: 4 }, /at least 5 spots.*one child/, 'spots');
  world.fails(club, { ...valid, spots: 7.5 }, /whole number/, 'spots');
  world.fails(club, { ...valid, spots: 501 }, /500 spots or fewer/, 'spots');
  world.fails(club, { ...valid, costPerSpotCents: 9_00 }, /from \$10 to \$1,500/, 'cost');
  world.fails(club, { ...valid, costPerSpotCents: 99_50 }, /whole dollars/, 'cost');
  world.fails(club, { ...valid, sport: 'tennis' }, /one of your sports/, 'sport');
  world.fails(club, { ...valid, season: 'fall-2026' }, /hasn’t started/, 'season');
  world.fails(club, { ...valid, covers: [] }, /what the money covers/, 'covers');
  world.ok(club, valid);
  world.fails(club, valid, /already asked for soccer in Spring 2027/, 'season');
});

test('people can only act for themselves', () => {
  const world = new World();
  const club = world.club();
  const rival = world.club({ name: 'Rival Club' });
  const sponsor = world.sponsor('acme');
  const requestId = world.ask(club);

  world.fails(club, { type: 'request.approve', requestId }, /Only a PLAY2PLAY admin/);
  world.fails(sponsor, { type: 'org.verify', organizationId: club.id }, /Only a PLAY2PLAY admin/);
  world.fails(
    rival,
    {
      type: 'request.submit',
      organizationId: club.id,
      sport: 'soccer',
      season: 'fall-2027',
      spots: 9,
      costPerSpotCents: 100_00,
      covers: ['fees'],
    },
    /your own account/,
  );
  world.fails(
    club,
    { type: 'commitment.create', sponsorId: sponsor.id, sport: 'any', state: 'any', amountCents: 1_000_00 },
    /your own account/,
  );
  world.commit(sponsor, 1_000_00);
  world.ok(dana, { type: 'request.approve', requestId });
  world.ok(theo, { type: 'request.pay', requestId });
  world.fails(rival, { type: 'report.submit', requestId, spotsFilled: 3 }, /your own account/);
});

test('the admin who approves a grant can’t release its money', () => {
  const world = new World();
  const requestId = world.ask(world.club());
  world.commit(world.sponsor('acme'), 1_000_00);
  world.ok(dana, { type: 'request.approve', requestId });
  world.fails(dana, { type: 'request.pay', requestId }, /someone else has to release/);
  world.ok(theo, { type: 'request.pay', requestId });
  world.fails(theo, { type: 'request.pay', requestId }, /isn’t ready to be paid/);
});

test('steps can’t be skipped or repeated', () => {
  const world = new World();
  const club = world.club({}, false);
  const requestId = world.ask(club);
  world.fails(dana, { type: 'request.approve', requestId }, /Verify the club/);
  world.fails(theo, { type: 'request.pay', requestId }, /isn’t ready/);
  world.fails(dana, { type: 'report.verify', requestId }, /no count to check/);
  world.ok(dana, { type: 'org.verify', organizationId: club.id });
  world.fails(dana, { type: 'org.verify', organizationId: club.id }, /already been reviewed/);
  world.ok(dana, { type: 'request.approve', requestId });
  world.fails(dana, { type: 'request.approve', requestId }, /already been reviewed/);
  world.fails(theo, { type: 'request.pay', requestId }, /isn’t ready/); // approved, but no money yet
});

test('declining a club also closes its open requests', () => {
  const world = new World();
  const club = world.club({}, false);
  const requestId = world.ask(club);
  world.ok(dana, { type: 'org.decline', organizationId: club.id, reason: 'no-checks' });
  assert.equal(world.request(requestId).status, 'declined');
  assert.equal(world.request(requestId).declineReason, 'club');
  world.fails(
    club,
    {
      type: 'request.submit',
      organizationId: club.id,
      sport: 'soccer',
      season: 'fall-2027',
      spots: 9,
      costPerSpotCents: 100_00,
      covers: ['fees'],
    },
    /wasn't approved/,
  );
});

test('a declined request can be asked for again', () => {
  const world = new World();
  const club = world.club();
  const requestId = world.ask(club);
  world.ok(dana, { type: 'request.decline', requestId, reason: 'cost' });
  world.ask(club, { costPerSpotCents: 80_00 });
});

test('a count that is sent back can be corrected', () => {
  const world = new World();
  const club = world.club();
  const requestId = world.ask(club);
  world.commit(world.sponsor('acme'), 1_000_00);
  world.ok(dana, { type: 'request.approve', requestId });
  world.ok(theo, { type: 'request.pay', requestId });
  world.fails(club, { type: 'report.submit', requestId, spotsFilled: 11 }, /from 0 to 10/, 'spotsFilled');
  world.ok(club, { type: 'report.submit', requestId, spotsFilled: 10 });
  world.ok(dana, { type: 'report.return', requestId, reason: 'count' });
  assert.equal(world.request(requestId).status, 'paid');
  world.ok(club, { type: 'report.submit', requestId, spotsFilled: 9 });
  world.ok(dana, { type: 'report.verify', requestId });
  assert.deepEqual(
    world.state.reports.map((r) => [r.spotsFilled, r.status]),
    [
      [10, 'returned'],
      [9, 'verified'],
    ],
  );
  allPass(world);
});

test('commitments are whole-dollar gifts within limits', () => {
  const world = new World();
  const sponsor = world.sponsor('acme');
  const base = { type: 'commitment.create', sponsorId: sponsor.id, sport: 'any', state: 'any' } as const;
  for (const amountCents of [0, 499_00, -5_000_00, 5_000_50, 1_000_001_00, Number.NaN]) {
    world.fails(sponsor, { ...base, amountCents }, /whole-dollar amount from \$500/, 'amount');
  }
});
