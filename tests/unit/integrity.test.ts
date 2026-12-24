import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditPayload, findTampering } from '../../src/domain/audit.ts';
import { sha256Hex } from '../../src/domain/sha256.ts';
import { SPORT_IDS, openSeasons } from '../../src/domain/catalog.ts';
import { execute, type Command } from '../../src/domain/commands.ts';
import { widgetSummary } from '../../src/domain/impact.ts';
import { checkBooks } from '../../src/domain/invariants.ts';
import { balances, post } from '../../src/domain/ledger.ts';
import { createDemoState } from '../../src/domain/seed.ts';
import type { Actor, State } from '../../src/domain/types.ts';
import { NOW, World, dana, theo, visitor } from './helpers.ts';

const failing = (state: State) =>
  checkBooks(state)
    .filter((check) => !check.ok)
    .map((check) => check.id);

test('the demo starts with every promise kept', () => {
  const state = createDemoState();
  assert.deepEqual(failing(state), []);
  assert.deepEqual(state, createDemoState(), 'and is the same every time');
  const waiting = new Set(state.requests.map((r) => r.status));
  for (const status of ['submitted', 'approved', 'funded', 'paid', 'reported', 'verified'] as const) {
    assert.ok(waiting.has(status), `shows a request that is ${status}`);
  }
});

test('the ledger refuses to mix books, lose money or overdraw', () => {
  const entry = { id: 'x', at: NOW, kind: 'fee', memo: 'test' } as const;
  assert.throws(
    // @ts-expect-error Business accounts don't exist in the scholarship book
    () => post([], { ...entry, book: 'scholarship', lines: { unmatched: -100, operating_cash: 100 } }),
    /leaves its book/,
  );
  assert.throws(
    () => post([], { ...entry, book: 'scholarship', lines: { unmatched: -100, reserved: 99 } }),
    /does not balance/,
  );
  assert.throws(
    () => post([], { ...entry, book: 'scholarship', lines: { unmatched: -100, reserved: 100 } }),
    /overdrawn/,
  );
});

test('platform fees never touch scholarship money', () => {
  const world = new World();
  const sponsor = world.sponsor('acme');
  world.commit(sponsor, 5_000_00);
  const before = balances(world.state.ledger, 'scholarship');
  world.ok(theo, { type: 'fee.invoice', sponsorId: sponsor.id, amountCents: 900_00, memo: 'Platform fee' });
  assert.deepEqual(balances(world.state.ledger, 'scholarship'), before);
  assert.equal(balances(world.state.ledger, 'operating').operating_cash, 900_00);
});

test('the audit log shows edits, deletions and reordering', () => {
  const { audit } = createDemoState();
  assert.equal(findTampering(audit), null);

  const edited = structuredClone(audit);
  const approval = edited.find((record) => record.action === 'request.approved')!;
  approval.detail = approval.detail.replace('40 soccer spots', '90 soccer spots');
  assert.equal(findTampering(edited), approval.seq);
  assert.equal(findTampering(audit.toSpliced(4, 1)), 5);
  const swapped = structuredClone(audit);
  [swapped[6], swapped[7]] = [swapped[7]!, swapped[6]!];
  assert.equal(findTampering(swapped), 7);
});

test('a forged record with a freshly made fingerprint still breaks the chain', () => {
  const { audit } = createDemoState();
  const forged = audit[19]!;
  forged.detail = 'Nothing to see here.';
  forged.hash = sha256Hex(auditPayload(forged));
  assert.equal(findTampering(audit), 21, 'the next record still points at the original');
});

test('two different audit records can’t produce the same text to hash', () => {
  const base = { seq: 1, at: NOW, actorRole: 'admin', actorName: 'Dana', prevHash: '' } as const;
  const a = auditPayload({ ...base, action: 'a,1:b', subject: 'c', detail: 'd' });
  const b = auditPayload({ ...base, action: 'a', subject: 'b,1:c', detail: 'd' });
  assert.notEqual(a, b);
});

test('broken books are noticed', () => {
  const state = createDemoState();
  const mixed = structuredClone(state);
  mixed.ledger[5]!.lines[0]!.account = 'operating_cash';
  assert.ok(failing(mixed).includes('separate'));
  const lost = structuredClone(state);
  lost.ledger.splice(4, 1);
  assert.ok(failing(lost).includes('traceable'));
  const alone = structuredClone(state);
  alone.payouts[0]!.paidBy = alone.payouts[0]!.approvedBy;
  assert.deepEqual(failing(alone), ['two-people']);
});

test('nothing public names a club, a town or a person', () => {
  const state = createDemoState();
  for (const sponsor of state.sponsors) {
    const text = JSON.stringify(widgetSummary(state, sponsor.key));
    for (const organization of state.organizations) {
      assert.ok(!text.includes(organization.name) && !text.includes(organization.city));
    }
    assert.ok(!text.includes('Dana') && !text.includes('Theo'));
  }
  assert.equal(widgetSummary(state, 'nobody'), null);
});

test('there is nowhere to store anything about a child', () => {
  const fields = new Set<string>();
  const collect = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        fields.add(key);
        collect(child);
      }
    }
  };
  collect(createDemoState());
  const personal =
    /child|kid|parent|guardian|birth|dob|age|gender|email|phone|address|photo|firstname|lastname|note|comment/i;
  assert.deepEqual(
    [...fields].filter((field) => personal.test(field)),
    [],
  );
});

/** A small repeatable random generator, so a failure can be replayed from its seed. */
function randomizer(seed: number) {
  let n = seed;
  const next = () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(list: readonly T[]): T => list[int(0, list.length - 1)]!;
  return { int, pick };
}

test('no sequence of commands breaks a money rule', () => {
  let accepted = 0;
  let refused = 0;
  const reached = new Set<string>();

  for (let seed = 1; seed <= 60; seed++) {
    const { int, pick } = randomizer(seed);
    let state = createDemoState();
    let ids = 0;

    for (let step = 0; step < 60; step++) {
      const organization = pick(state.organizations);
      const request = pick(state.requests);
      const sponsor = pick(state.sponsors);
      const asClub = (id: string): Actor => ({ id: 'c', name: 'Club', role: 'organization', memberOf: id });
      const asSponsor: Actor = { id: 's', name: sponsor.name, role: 'sponsor', memberOf: sponsor.id };
      const everyone = [
        dana,
        theo,
        asClub(organization.id),
        asClub(request.organizationId),
        asSponsor,
        visitor,
      ];
      const command: Command = pick<() => Command>([
        () => ({
          type: 'org.register',
          name: `Club ${step}`,
          kind: 'nonprofit',
          city: 'Testville',
          state: pick(['IL', 'NJ', 'OH']),
          sports: [pick(SPORT_IDS), pick(SPORT_IDS)],
          coachesChecked: true,
          acceptsGamblingMoney: pick([true, false]),
        }),
        () => ({ type: 'org.verify', organizationId: organization.id }),
        () => ({ type: 'org.decline', organizationId: organization.id, reason: 'duplicate' }),
        () => ({
          type: 'request.submit',
          organizationId: organization.id,
          sport: pick(organization.sports),
          season: pick(openSeasons(NOW)),
          spots: int(3, 80),
          costPerSpotCents: int(5, 400) * 100,
          covers: ['fees'],
        }),
        () => ({ type: 'request.approve', requestId: request.id }),
        () => ({ type: 'request.decline', requestId: request.id, reason: 'cost' }),
        () => ({ type: 'request.pay', requestId: request.id }),
        () => ({ type: 'report.submit', requestId: request.id, spotsFilled: int(0, request.spots + 1) }),
        () => ({ type: 'report.verify', requestId: request.id }),
        () => ({ type: 'report.return', requestId: request.id, reason: 'count' }),
        () => ({
          type: 'commitment.create',
          sponsorId: sponsor.id,
          sport: pick(['any', ...SPORT_IDS] as const),
          state: pick(['any', 'IL', 'NJ', 'OH', 'AZ', 'PA'] as const),
          amountCents: int(400, 20_000) * 100,
        }),
        () => ({
          type: 'fee.invoice',
          sponsorId: sponsor.id,
          amountCents: int(0, 900) * 100,
          memo: 'Platform fee',
        }),
      ])();

      // Usually the right person asks. One time in five it is anyone at all.
      const rightActor: Actor =
        command.type === 'org.register'
          ? visitor
          : command.type === 'request.submit'
            ? asClub(organization.id)
            : command.type === 'report.submit'
              ? asClub(request.organizationId)
              : command.type === 'commitment.create'
                ? asSponsor
                : pick([dana, theo]);
      const result = execute(state, command, {
        now: new Date(Date.parse(NOW) + step * 1000).toISOString(),
        actor: int(1, 5) === 1 ? pick(everyone) : rightActor,
        newId: (prefix) => `${prefix}_f${++ids}`,
      });
      if (!result.ok) {
        refused++;
        continue;
      }
      accepted++;
      reached.add(command.type);
      state = result.state;
      assert.deepEqual(failing(state), [], `seed ${seed}, step ${step}: ${command.type}`);
    }
  }
  assert.ok(accepted > 500 && refused > 500, `accepted ${accepted}, refused ${refused}`);
  assert.equal(reached.size, 12, `only reached ${[...reached].join(', ')}`);
});
