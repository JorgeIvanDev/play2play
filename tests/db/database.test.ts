import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { SPORT_IDS, openSeasons } from '../../src/domain/catalog.ts';
import { TABLES, changesBetween, toRow } from '../../src/domain/changes.ts';
import { execute, type Command } from '../../src/domain/commands.ts';
import { openNeeds, widgetSummary } from '../../src/domain/impact.ts';
import { publicCount, publicTotal } from '../../src/domain/privacy.ts';
import { ADMINS, createDemoState } from '../../src/domain/seed.ts';
import { emptyState, type Actor, type State } from '../../src/domain/types.ts';

/**
 * Runs against a real Postgres (15 or newer). Set DATABASE_URL to a server where you may create
 * databases. Each run makes its own and drops it afterwards.
 */
const server = process.env.DATABASE_URL;
if (!server) throw new Error('Set DATABASE_URL to run the database tests. See docs/SETUP.md.');

const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const migrations = readdirSync(new URL('supabase/migrations/', root)).sort();
const created: string[] = [];

function psql(database: string, sql: string) {
  const url = new URL(server!);
  if (database) url.pathname = `/${database}`;
  const run = spawnSync('psql', [url.href, '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'], {
    input: sql,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (run.error) throw run.error;
  return { ok: run.status === 0, out: run.stdout.trim(), err: run.stderr };
}

function sql(database: string, text: string): string {
  const run = psql(database, text);
  assert.ok(run.ok, run.err);
  return run.out;
}

function newDatabase(name: string): string {
  const database = `play2play_test_${process.pid}_${name}`;
  sql('', `drop database if exists ${database}`);
  sql('', `create database ${database}`);
  created.push(database);
  sql(database, read('tests/db/supabase-shim.sql'));
  for (const file of migrations) sql(database, read(`supabase/migrations/${file}`));
  return database;
}

const apply = (from: State, to: State) => {
  const { expectedSeq, rows } = changesBetween(from, to);
  return `select public.apply_changes(${expectedSeq}, $json$${JSON.stringify(rows)}$json$::jsonb);\n`;
};

/** Everything in the database, in the same shape as the app's rows. */
function readBack(database: string): Record<string, unknown[]> {
  const tables = [...Object.values(TABLES), 'ledger_lines'];
  const parts = tables.map(
    (table) => `'${table}', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.${table} t)`,
  );
  return JSON.parse(sql(database, `select jsonb_build_object(${parts.join(', ')});`));
}

function assertSame(database: string, state: State) {
  const found = readBack(database);
  const wanted = changesBetween(emptyState(), state).rows;
  // Postgres writes "+00:00" where JavaScript writes ".000Z". Compare moments, not spelling.
  const normal = (rows: unknown[]) =>
    rows
      .map((row) =>
        JSON.stringify(
          Object.entries(row as object)
            .map(([k, v]) => [k, typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? Date.parse(v) : v])
            .sort(([a], [b]) => (String(a) < String(b) ? -1 : 1)),
        ),
      )
      .sort();
  for (const table of Object.keys(found)) {
    assert.deepEqual(normal(found[table]!), normal(wanted[table] ?? []), `${table} differs`);
  }
}

let demo: State;
let main: string;

before(() => {
  main = newDatabase('main');
  let script = '';
  demo = createDemoState((from, to) => {
    script += apply(from, to);
  });
  sql(main, script);
});

after(() => {
  for (const database of created) psql('', `drop database if exists ${database} with (force)`);
});

test('the whole demo replays through the database, command by command', () => {
  assertSame(main, demo);
});

test('the committed seed file loads the same data', () => {
  const database = newDatabase('seed');
  sql(database, read('supabase/seed.sql'));
  assertSame(database, demo);
});

test('the database and the app agree on every public number', () => {
  for (const sponsor of demo.sponsors) {
    const found = JSON.parse(sql(main, `select public.widget_summary('${sponsor.key}');`));
    assert.deepEqual(found, widgetSummary(demo, sponsor.key));
  }
  assert.equal(sql(main, `select public.widget_summary('nobody');`), '');
  assert.deepEqual(JSON.parse(sql(main, 'select public.open_needs();')), openNeeds(demo));
});

test('the database hides small counts exactly as the app does', () => {
  for (const n of [0, 1, 4, 5, 999, 1240, 1_000_000]) {
    const found = sql(
      main,
      `select jsonb_build_object('count', private.public_count(${n}), 'label', private.public_count_label(${n}));`,
    );
    assert.deepEqual(JSON.parse(found), publicCount(n));
  }
});

test('the database hides totals exactly as the app does', () => {
  for (const counts of [[], [0], [3], [4, 4], [38, 3], [38, 45], [1240, 2, 1]]) {
    const found = sql(main, `select private.public_total('{${counts.join(',')}}'::bigint[]);`);
    const { atLeast, isExact, label } = publicTotal(counts);
    assert.deepEqual(JSON.parse(found), {
      verifiedSpots: atLeast,
      verifiedSpotsExact: isExact,
      verifiedSpotsLabel: label,
    });
  }
});

test('the database accepts whatever the app accepts, and ends up the same', () => {
  const { dana, theo } = ADMINS;
  for (const seed of [11, 22, 33, 44]) {
    let n = seed;
    const int = (min: number, max: number) => {
      n = (Math.imul(n, 1103515245) + 12345) & 0x7fffffff;
      return min + ((n >> 8) % (max - min + 1));
    };
    const pick = <T>(list: readonly T[]): T => list[int(0, list.length - 1)]!;
    let state = demo;
    let script = apply(emptyState(), demo);
    let steps = 0;
    let ids = 0;

    for (let step = 0; step < 150; step++) {
      const organization = pick(state.organizations);
      const request = pick(state.requests);
      const sponsor = pick(state.sponsors);
      const as = (role: 'organization' | 'sponsor', id: string): Actor => ({
        id,
        name: 'Someone',
        role,
        memberOf: id,
      });
      const [actor, command] = pick<() => [Actor, Command]>([
        () => [
          { id: 'new', name: 'New', role: 'organization' },
          {
            type: 'org.register',
            name: `Peñarol ${step}`,
            kind: 'public',
            city: 'Testville',
            state: pick(['IL', 'NJ', 'OH']),
            sports: [pick(SPORT_IDS)],
            coachesChecked: true,
            acceptsGamblingMoney: pick([true, false]),
          },
        ],
        () => [dana, { type: 'org.verify', organizationId: organization.id }],
        () => [dana, { type: 'org.decline', organizationId: organization.id, reason: 'no-checks' }],
        () => [
          as('organization', organization.id),
          {
            type: 'request.submit',
            organizationId: organization.id,
            sport: pick(organization.sports),
            season: pick(openSeasons('2026-12-24T00:00:00Z')),
            spots: int(5, 60),
            costPerSpotCents: int(10, 300) * 100,
            covers: ['fees'],
          },
        ],
        () => [dana, { type: 'request.approve', requestId: request.id }],
        () => [theo, { type: 'request.pay', requestId: request.id }],
        () => [
          as('organization', request.organizationId),
          { type: 'report.submit', requestId: request.id, spotsFilled: int(0, request.spots) },
        ],
        () => [theo, { type: 'report.verify', requestId: request.id }],
        () => [theo, { type: 'report.return', requestId: request.id, reason: 'early' }],
        () => [
          as('sponsor', sponsor.id),
          {
            type: 'commitment.create',
            sponsorId: sponsor.id,
            sport: pick(['any', ...SPORT_IDS] as const),
            state: pick(['any', 'IL', 'NJ', 'OH', 'AZ'] as const),
            amountCents: int(500, 9_000) * 100,
          },
        ],
      ])();
      const now = new Date(Date.UTC(2026, 11, 24, 12, 0, step, 7)).toISOString();
      const result = execute(state, command, { now, actor, newId: (prefix) => `${prefix}_r${++ids}` });
      if (!result.ok) continue;
      script += apply(state, result.state);
      state = result.state;
      steps++;
    }
    assert.ok(steps > 30, `only ${steps} steps ran`);
    const database = newDatabase(`random${seed}`);
    sql(database, script);
    assertSame(database, state);
    for (const sponsor of state.sponsors) {
      const found = JSON.parse(sql(database, `select public.widget_summary('${sponsor.key}');`));
      assert.deepEqual(found, widgetSummary(state, sponsor.key));
    }
  }
});

/** Runs as the database owner and always rolls back. The rule has to be what stops it. */
function refuses(statement: string, message: RegExp) {
  const run = psql(main, `begin;\n${statement}\nset constraints all immediate;\nrollback;`);
  assert.ok(!run.ok, `The database allowed: ${statement}`);
  assert.match(run.err, message);
}

test('scholarship money can’t be written into the business, even by hand', () => {
  refuses(
    `insert into public.ledger_entries values ('x', now(), 'operating', 'fee', 'Skim', null, null);
     insert into public.ledger_lines values ('x', 'operating', 'reserved', -100), ('x', 'operating', 'operating_cash', 100);`,
    /ledger_lines_book_account_fkey/,
  );
  refuses(
    `insert into public.ledger_entries values ('x', now(), 'operating', 'fee', 'Skim', null, null);
     insert into public.ledger_lines values ('x', 'scholarship', 'reserved', -100), ('x', 'operating', 'operating_cash', 100);`,
    /ledger_lines_entry_id_book_fkey/,
  );
});

test('entries that don’t balance are refused', () => {
  refuses(
    `insert into public.ledger_entries values ('x', now(), 'operating', 'fee', 'Fee', null, null);
     insert into public.ledger_lines values ('x', 'operating', 'fees_invoiced', -100), ('x', 'operating', 'operating_cash', 90);`,
    /does not balance/,
  );
  refuses(
    `insert into public.ledger_entries values ('x', now(), 'operating', 'fee', 'Empty', null, null);`,
    /does not balance/,
  );
  refuses(
    `insert into public.ledger_lines select entry_id, book, 'unmatched', 5 from public.ledger_lines where account = 'paid_to_clubs' and amount_cents > 0 limit 1;`,
    /does not balance/,
  );
});

test('history can’t be edited or deleted', () => {
  for (const table of ['audit_log', 'ledger_entries', 'ledger_lines', 'payouts', 'commitments']) {
    refuses(`delete from public.${table};`, /can only be added to/);
    refuses(`truncate public.${table} cascade;`, /can only be added to/);
  }
  refuses(`update public.audit_log set detail = 'Nothing happened' where seq = 3;`, /can only be added to/);
  refuses(`update public.commitments set amount_cents = 100000;`, /can only be added to/);
});

test('a forged audit record is refused', () => {
  const last = demo.audit.at(-1)!;
  const row = (seq: number, prev: string, hash: string) =>
    `insert into public.audit_log values (${seq}, now(), 'admin', 'Dana', 'x', 'x', 'Forged', '${prev}', '${hash}');`;
  refuses(row(last.seq + 1, last.hash, 'f'.repeat(64)), /does not match its hash/);
  refuses(row(last.seq + 1, '0'.repeat(64), 'f'.repeat(64)), /does not follow the last one/);
  refuses(row(last.seq + 5, last.hash, 'f'.repeat(64)), /does not follow the last one/);
});

test('one person can’t approve and pay', () => {
  const request = demo.requests.find((r) => r.status === 'funded')!;
  const pay = (approver: string, payer: string) =>
    `insert into public.payouts values ('x', '${request.id}', 100, '${approver}', '${payer}', now(), true);`;
  refuses(pay(request.approvedBy!, request.approvedBy!), /payouts_check/);
  refuses(pay('someone-else', request.approvedBy!), /payouts_request_id_approved_by_fkey/);
});

test('apply_changes refuses stale, unsigned and overspent changes', () => {
  const requestId = demo.requests.find((r) => r.status === 'submitted' && r.sport === 'swimming')!.id;
  const result = execute(
    demo,
    { type: 'request.approve', requestId },
    {
      now: '2026-12-24T12:00:00.000Z',
      actor: ADMINS.dana,
      newId: (prefix) => `${prefix}_z`,
    },
  );
  assert.ok(result.ok);
  const { expectedSeq, rows } = changesBetween(demo, result.state);
  const call = (seq: number, body: object) =>
    `select public.apply_changes(${seq}, $json$${JSON.stringify(body)}$json$::jsonb);`;

  refuses(call(expectedSeq - 1, rows), /out of date/);
  refuses(call(expectedSeq, { ...rows, audit_log: [] }), /must say who made it/);
  const greedy = structuredClone(rows);
  const allocation = greedy.allocations![0] as { amount_cents: number };
  allocation.amount_cents += 50_000_00;
  refuses(call(expectedSeq, greedy), /is overspent/);
  assertSame(main, demo); // nothing above left a trace

  // Two admins press Approve at the same moment: the first wins and the second must reload.
  sql(main, `begin; ${call(expectedSeq, rows)} rollback;`);
  refuses(`${call(expectedSeq, rows)} ${call(expectedSeq, rows)}`, /out of date/);
});

test('a club that says no to gambling money is protected by the database too', () => {
  const club = demo.organizations.find((o) => !o.acceptsGamblingMoney && o.state === 'PA')!;
  const request = demo.requests.find((r) => r.organizationId === club.id)!;
  const gambling = demo.commitments.find(
    (c) => demo.sponsors.find((s) => s.id === c.sponsorId)!.category === 'gambling',
  )!;
  refuses(
    `insert into public.allocations values ('x', '${gambling.id}', '${request.id}', 1, 13000, null, 0, now());
     select private.check_fund();`,
    /does not accept gambling money/,
  );
});

test('people only see their own side', () => {
  const club = demo.organizations[0]!;
  const sponsor = demo.sponsors[0]!;
  const ids = {
    club: '00000000-0000-4000-8000-000000000001',
    sponsor: '00000000-0000-4000-8000-000000000002',
    admin: '00000000-0000-4000-8000-000000000003',
    stranger: '00000000-0000-4000-8000-000000000004',
  };
  sql(
    main,
    `insert into auth.users values ${Object.values(ids)
      .map((id) => `('${id}')`)
      .join(', ')};
     insert into public.memberships values
       ('${ids.club}', 'organization', '${club.id}', null),
       ('${ids.sponsor}', 'sponsor', null, '${sponsor.id}'),
       ('${ids.admin}', 'admin', null, null);`,
  );
  const as = (role: string, id: string | null, query: string) =>
    psql(
      main,
      `begin; select set_config('request.jwt.claims', '${id ? JSON.stringify({ sub: id }) : ''}', true) is null \\g /dev/null
      set local role ${role}; ${query}`,
    );
  const count = (id: string, table: string) =>
    Number(as('authenticated', id, `select count(*) from public.${table};`).out);
  const funded = new Set(
    demo.allocations
      .filter((a) => demo.commitments.find((c) => c.id === a.commitmentId)!.sponsorId === sponsor.id)
      .map((a) => demo.requests.find((r) => r.id === a.requestId)!.organizationId),
  );

  assert.equal(count(ids.club, 'organizations'), 1);
  assert.equal(count(ids.club, 'requests'), demo.requests.filter((r) => r.organizationId === club.id).length);
  assert.equal(count(ids.club, 'commitments'), 0);
  assert.equal(count(ids.sponsor, 'organizations'), funded.size);
  assert.equal(
    count(ids.sponsor, 'commitments'),
    demo.commitments.filter((c) => c.sponsorId === sponsor.id).length,
  );
  assert.equal(count(ids.sponsor, 'payouts'), 0);
  for (const table of ['ledger_entries', 'ledger_lines', 'audit_log', 'ledger_accounts']) {
    assert.equal(count(ids.club, table), 0);
    assert.equal(count(ids.sponsor, table), 0);
    assert.ok(count(ids.admin, table) > 0);
  }
  for (const table of [...Object.values(TABLES), 'ledger_lines', 'memberships']) {
    assert.equal(count(ids.stranger, table), 0, `a stranger can read ${table}`);
    const visitor = as('anon', null, `select count(*) from public.${table};`);
    assert.match(visitor.err, /permission denied/, `the public can read ${table}`);
  }
});

test('nobody can write to a table directly, not even the server’s own key', () => {
  for (const role of ['anon', 'authenticated', 'service_role']) {
    for (const table of [...Object.values(TABLES), 'ledger_lines', 'ledger_accounts']) {
      for (const statement of [
        `delete from public.${table}`,
        `insert into public.${table} default values`,
        `truncate public.${table}`,
      ]) {
        const run = psql(main, `begin; set local role ${role}; ${statement};`);
        assert.match(run.err, /permission denied/, `${role}: ${statement}`);
      }
    }
  }
  for (const role of ['anon', 'authenticated']) {
    const run = psql(main, `begin; set local role ${role}; select public.apply_changes(0, '{}');`);
    assert.match(run.err, /permission denied for function apply_changes/);
  }
  const visitor = psql(main, `begin; set local role anon; select public.open_needs();`);
  assert.match(visitor.err, /permission denied for function open_needs/);
  assert.ok(psql(main, `begin; set local role anon; select public.widget_summary('thimblewick');`).ok);
});

test('every table has row-level security on', () => {
  const open = sql(
    main,
    `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity;`,
  );
  assert.equal(open, '');
});

test('the app and the database spell every column the same way', () => {
  const columns = JSON.parse(
    sql(
      main,
      `select jsonb_object_agg(table_name, names) from (select table_name, jsonb_agg(column_name order by column_name) names from information_schema.columns where table_schema = 'public' group by 1) t;`,
    ),
  );
  for (const [list, table] of Object.entries(TABLES)) {
    const { lines: _, ...row } = toRow(demo[list as keyof State][0]!);
    assert.deepEqual(Object.keys(row).sort(), columns[table], table);
  }
});
