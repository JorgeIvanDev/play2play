import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ADMINS } from '../../src/domain/seed.ts';
import { DEMO_KEY, NEW_CLUB, asClub, createDemoStore, payerFor } from '../../src/lib/demo-store.ts';
import { outcomeOf } from '../../src/lib/outcome.ts';
import { DEMO_WIDGETS_KEY } from '../../src/widget/render.ts';

function memory() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

test('a visitor’s changes are still there after a reload', () => {
  const storage = memory();
  const store = createDemoStore(storage);
  const result = store.run(
    {
      type: 'org.register',
      name: 'Test Club',
      kind: 'school',
      city: 'Testville',
      state: 'WI',
      sports: ['hockey'],
      coachesChecked: true,
      acceptsGamblingMoney: false,
    },
    NEW_CLUB,
  );
  assert.ok(result.ok);
  assert.equal(store.get().clubId, result.createdId, 'the new club becomes the one you look through');
  assert.deepEqual(createDemoStore(storage).get(), store.get());
  store.reset();
  assert.deepEqual(createDemoStore(storage).get(), store.opening);
});

test('a damaged or hand-edited demo starts over instead of breaking', () => {
  const good = memory();
  const store = createDemoStore(good);
  store.view({});
  const saved = JSON.parse(good.items.get(DEMO_KEY)!);

  const paidTwice = structuredClone(saved);
  paidTwice.state.ledger.push(paidTwice.state.ledger.at(-1));
  const noClub = { ...saved, clubId: 'missing' };
  for (const bad of [
    '{',
    'null',
    '{}',
    '[]',
    '{"state":{}}',
    JSON.stringify(paidTwice),
    JSON.stringify(noClub),
  ]) {
    const storage = memory();
    storage.setItem(DEMO_KEY, bad);
    const fresh = createDemoStore(storage);
    assert.deepEqual(fresh.get(), fresh.opening, bad.slice(0, 40));
  }
});

test('the demo works when the browser blocks storage', () => {
  const blocked = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  };
  const store = createDemoStore(blocked);
  let changes = 0;
  store.subscribe(() => changes++);
  store.view({ sponsorId: store.get().state.sponsors[1]!.id });
  assert.equal(changes, 1);
  assert.notEqual(store.get().sponsorId, store.opening.sponsorId);
});

test('checking a count updates that sponsor’s widget', () => {
  const storage = memory();
  const store = createDemoStore(storage);
  const { requests } = store.get().state;
  const requestId = requests.find((r) => r.status === 'reported')!.id;
  const command = { type: 'report.verify', requestId } as const;
  assert.ok(store.run(command, ADMINS.dana).ok);
  const widgets = JSON.parse(storage.items.get(DEMO_WIDGETS_KEY)!);
  assert.equal(widgets.moonquill.headline, '47');
  const outcome = outcomeOf(command, store.get().state)!;
  assert.match(outcome.text, /Moonquill Cinemas’s widget now shows these spots/);
  assert.equal(outcome.next!.view!.sponsorId, store.get().state.sponsors[2]!.id);
});

test('every step says who acts next, all the way round', () => {
  const store = createDemoStore(memory());
  const club = store.get().state.organizations[0]!;
  const step = (command: Parameters<typeof store.run>[0], actor: Parameters<typeof store.run>[1]) => {
    const result = store.run(command, actor);
    assert.ok(result.ok, result.ok ? '' : result.problem.message);
    return { id: result.createdId!, outcome: outcomeOf(command, store.get().state)! };
  };
  const asked = step(
    {
      type: 'request.submit',
      organizationId: club.id,
      sport: 'soccer',
      season: 'fall-2027',
      spots: 5,
      costPerSpotCents: 50_00,
      covers: ['fees'],
    },
    asClub(club),
  );
  assert.equal(asked.outcome.next!.href, '/admin');
  const approved = step({ type: 'request.approve', requestId: asked.id }, ADMINS.theo);
  assert.match(approved.outcome.text, /already covers it\. Dana can release/);
  const request = store.get().state.requests.find((r) => r.id === asked.id)!;
  const paid = step({ type: 'request.pay', requestId: asked.id }, payerFor(request));
  assert.deepEqual(paid.outcome.next!.view, { clubId: club.id });
  const counted = step({ type: 'report.submit', requestId: asked.id, spotsFilled: 5 }, asClub(club));
  assert.equal(counted.outcome.next!.href, '/admin');
  const checked = step({ type: 'report.verify', requestId: asked.id }, ADMINS.dana);
  assert.equal(checked.outcome.next!.href, '/widget');
});
