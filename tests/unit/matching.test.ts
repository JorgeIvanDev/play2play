import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sponsorImpact } from '../../src/domain/impact.ts';
import { checkBooks } from '../../src/domain/invariants.ts';
import { fundedSpots } from '../../src/domain/matching.ts';
import { World, dana, theo } from './helpers.ts';

test('a club that says no to gambling money never gets it', () => {
  const world = new World();
  const requestId = world.ask(world.club({ acceptsGamblingMoney: false }));
  world.ok(dana, { type: 'request.approve', requestId });
  world.commit(world.sponsor('casino', 'gambling'), 50_000_00);
  assert.equal(fundedSpots(world.state, requestId), 0);
  world.commit(world.sponsor('studio', 'games'), 1_000_00);
  assert.equal(world.request(requestId).status, 'funded');
});

test('money only reaches the sport and state it was given for', () => {
  const world = new World();
  const sponsor = world.sponsor('acme');
  const inIllinois = world.ask(world.club({ name: 'Illinois Club' }));
  const inOhio = world.ask(world.club({ name: 'Ohio Club', state: 'OH' }));
  world.ok(dana, { type: 'request.approve', requestId: inIllinois });
  world.ok(dana, { type: 'request.approve', requestId: inOhio });
  world.commit(sponsor, 5_000_00, 'soccer', 'OH');
  assert.equal(fundedSpots(world.state, inIllinois), 0);
  assert.equal(world.request(inOhio).status, 'funded');
});

test('money moves in whole spots, and several sponsors can share a club', () => {
  const world = new World();
  const requestId = world.ask(world.club(), { spots: 10, costPerSpotCents: 150_00 });
  world.ok(dana, { type: 'request.approve', requestId });
  const first = world.sponsor('first');
  world.commit(first, 1_000_00); // buys 6 spots, with $100 left over
  assert.equal(fundedSpots(world.state, requestId), 6);
  assert.equal(world.request(requestId).status, 'approved');
  assert.equal(sponsorImpact(world.state, first.id).money.unmatched, 100_00);
  world.commit(world.sponsor('second'), 1_000_00);
  assert.equal(world.request(requestId).status, 'funded');
  assert.deepEqual(
    world.state.allocations.map((a) => a.spots),
    [6, 4],
  );
});

test('clubs are served in the order they were approved', () => {
  const world = new World();
  const early = world.ask(world.club({ name: 'Early Club' }));
  const late = world.ask(world.club({ name: 'Late Club' }));
  world.ok(dana, { type: 'request.approve', requestId: late });
  world.ok(dana, { type: 'request.approve', requestId: early });
  world.commit(world.sponsor('acme'), 1_000_00);
  assert.equal(world.request(late).status, 'funded');
  assert.equal(fundedSpots(world.state, early), 0);
});

test('restricted money is used before flexible money', () => {
  const world = new World();
  const flexible = world.sponsor('flexible');
  const restricted = world.sponsor('restricted');
  world.commit(flexible, 1_000_00); // older, but could go anywhere
  world.commit(restricted, 1_000_00, 'soccer', 'IL');
  const requestId = world.ask(world.club());
  world.ok(dana, { type: 'request.approve', requestId });
  assert.equal(sponsorImpact(world.state, restricted.id).money.reserved, 1_000_00);
  assert.equal(sponsorImpact(world.state, flexible.id).money.reserved, 0);
});

test('money for empty spots goes back and reaches the next club', () => {
  const world = new World();
  const sponsor = world.sponsor('acme');
  const first = world.club({ name: 'First Club' });
  const firstRequest = world.ask(first, { spots: 10, costPerSpotCents: 100_00 });
  const secondRequest = world.ask(world.club({ name: 'Second Club' }), {
    spots: 5,
    costPerSpotCents: 100_00,
  });
  world.ok(dana, { type: 'request.approve', requestId: firstRequest });
  world.commit(sponsor, 1_000_00);
  world.ok(dana, { type: 'request.approve', requestId: secondRequest });
  assert.equal(fundedSpots(world.state, secondRequest), 0);

  world.ok(theo, { type: 'request.pay', requestId: firstRequest });
  world.ok(first, { type: 'report.submit', requestId: firstRequest, spotsFilled: 5 });
  world.ok(dana, { type: 'report.verify', requestId: firstRequest });
  assert.equal(world.request(secondRequest).status, 'funded');
  const impact = sponsorImpact(world.state, sponsor.id);
  assert.deepEqual(impact.money, { unmatched: 0, reserved: 500_00, paid: 0, verified: 500_00 });
  assert.equal(
    checkBooks(world.state).every((check) => check.ok),
    true,
  );
});

test('filled spots are credited to the first money in, and never more than were filled', () => {
  const world = new World();
  const club = world.club();
  const requestId = world.ask(club, { spots: 10, costPerSpotCents: 100_00 });
  world.ok(dana, { type: 'request.approve', requestId });
  world.commit(world.sponsor('first'), 600_00);
  world.commit(world.sponsor('second'), 500_00);
  world.ok(theo, { type: 'request.pay', requestId });
  world.ok(club, { type: 'report.submit', requestId, spotsFilled: 7 });
  world.ok(dana, { type: 'report.verify', requestId });
  assert.deepEqual(
    world.state.allocations.map((a) => [a.verifiedSpots, a.returnedCents]),
    [
      [6, 0],
      [1, 300_00],
    ],
  );
});
