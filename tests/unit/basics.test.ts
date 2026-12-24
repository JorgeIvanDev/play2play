import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { openSeasons, seasonLabel } from '../../src/domain/catalog.ts';
import { formatMoney, parseDollars } from '../../src/domain/money.ts';
import { auditCsv } from '../../src/lib/csv.ts';
import { problemWithName, publicCount, publicTotal } from '../../src/domain/privacy.ts';
import { sha256Hex } from '../../src/domain/sha256.ts';

test('SHA-256 matches Node’s, including block edges and non-English text', () => {
  const samples = [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 1000].map((n) => 'a'.repeat(n));
  samples.push('Peñarol Fútbol', '東京スポーツ', '⚽️ 24 spots', '12:hello,');
  for (const sample of samples) {
    assert.equal(sha256Hex(sample), createHash('sha256').update(sample).digest('hex'));
  }
});

test('money is shown in dollars and read back as whole cents', () => {
  assert.equal(formatMoney(3_840_00), '$3,840');
  assert.equal(formatMoney(12_34), '$12.34');
  assert.equal(parseDollars('$5,000'), 5_000_00);
  assert.equal(parseDollars(' 160 '), 160_00);
  for (const bad of ['', '12.50', '-5', 'abc', '1e6', '9999999999']) assert.equal(parseDollars(bad), null);
});

test('only seasons that have not started are open', () => {
  assert.deepEqual(openSeasons('2026-12-24T15:00:00Z'), [
    'spring-2027',
    'summer-2027',
    'fall-2027',
    'winter-2027',
  ]);
  assert.deepEqual(openSeasons('2026-08-31T23:59:59Z', 2), ['fall-2026', 'winter-2026']);
  assert.deepEqual(openSeasons('2026-09-01T00:00:00Z', 1), ['winter-2026']);
  assert.equal(seasonLabel('fall-2026'), 'Fall 2026');
});

test('names can’t carry contact details or dates', () => {
  for (const good of ['Marlow Bay Soccer', "St. Mary's (Girls) U12", 'Peñarol Fútbol', 'Club 1889']) {
    assert.equal(problemWithName(good, 'club name'), null, good);
  }
  for (const bad of [
    '',
    'A',
    'x'.repeat(61),
    'coach@example.com',
    'www.club.example',
    'myclub.org',
    'Call 312-555-0142',
    'Sam 04/12/2015',
    'Club <b>',
    'Club\nTwo',
  ]) {
    assert.notEqual(problemWithName(bad, 'club name'), null, JSON.stringify(bad));
  }
});

test('public counts under five are withheld', () => {
  assert.deepEqual(publicCount(0), { count: 0, label: '0' });
  for (const n of [1, 2, 3, 4]) assert.deepEqual(publicCount(n), { count: null, label: 'Fewer than 5' });
  assert.deepEqual(publicCount(5), { count: 5, label: '5' });
  assert.deepEqual(publicCount(1240), { count: 1240, label: '1,240' });
});

test('a withheld count can’t be found by subtracting from the total', () => {
  assert.deepEqual(publicTotal([38, 45]), { atLeast: 83, isExact: true, label: '83' });
  assert.deepEqual(publicTotal([]), { atLeast: 0, isExact: true, label: '0' });
  assert.deepEqual(publicTotal([0, 0]), { atLeast: 0, isExact: true, label: '0' });
  assert.deepEqual(publicTotal([1240, 3]), { atLeast: 1240, isExact: false, label: 'At least 1,240' });
  assert.deepEqual(publicTotal([3]), { atLeast: 0, isExact: false, label: 'Fewer than 5' });
  assert.deepEqual(publicTotal([4, 4]), { atLeast: 0, isExact: false, label: 'Fewer than 10' });

  // Every hidden value from 1 to 4 has to look exactly the same from outside.
  for (const others of [[], [38], [38, 45, 0]]) {
    const views = [1, 2, 3, 4].map((hidden) => JSON.stringify(publicTotal([...others, hidden])));
    assert.equal(new Set(views).size, 1);
  }
});

test('the audit log opens safely in a spreadsheet', () => {
  const record = {
    seq: 1,
    at: '2026-12-24T15:00:00.000Z',
    actorRole: 'organization',
    actorName: '-SUM(A1:A9)',
    action: 'request.submitted',
    subject: 'req_1',
    detail: 'Asked for "all" the spots, please.',
    prevHash: '0',
    hash: 'f',
  } as const;
  const [header, row] = auditCsv([record]).split('\r\n');
  assert.equal(header, 'seq,at,actorRole,actorName,action,subject,detail,prevHash,hash');
  assert.match(row!, /"'-SUM\(A1:A9\)"/, 'a name that looks like a formula stays text');
  assert.match(row!, /"Asked for ""all"" the spots, please\."/);
});
