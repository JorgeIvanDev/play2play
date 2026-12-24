import assert from 'node:assert/strict';
import { test } from 'node:test';
import { widgetSummary, type WidgetSummary } from '../../src/domain/impact.ts';
import { createDemoState } from '../../src/domain/seed.ts';
import { contrast, readableOn } from '../../src/widget/color.ts';
import { renderWidget, widgetText } from '../../src/widget/render.ts';
import { DEFAULT_STYLE, embedPath, iframeSnippet, readStyle, scriptSnippet } from '../../src/widget/style.ts';

const origin = 'https://play2play.example';
const live = { origin, script: true };
const summary = widgetSummary(createDemoState(), 'thimblewick')!;
const withSpots = (verified: number, awaiting: number): WidgetSummary => ({
  ...summary,
  verifiedSpots: verified,
  verifiedSpotsExact: true,
  verifiedSpotsLabel: String(verified),
  awaitingSpots: awaiting,
});

test('the widget shows funding progress and checked spots', () => {
  const html = renderWidget(summary, DEFAULT_STYLE, live);
  const text = html
    .replace(/<style>.*?<\/style>|<script>.*?<\/script>/gs, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
  assert.match(text, /38 kids’ spots filled and checked/);
  assert.match(text, /\$11,100 of \$20,000 paid to clubs/);
  assert.match(text, /This gift is fixed\. Playing more doesn’t change it\./);
  assert.match(text, /Simulated, by PLAY2PLAY/);
  assert.match(html, /href="https:\/\/play2play\.example\/proof\/thimblewick"/);
});

test('the widget is small, loads nothing else and never asks anyone to play or pay', () => {
  for (const layout of ['card', 'strip'] as const) {
    const html = renderWidget(summary, { ...DEFAULT_STYLE, layout, theme: 'auto' }, live);
    assert.ok(Buffer.byteLength(html) < 9_000, `${layout} is ${Buffer.byteLength(html)} bytes`);
    assert.doesNotMatch(
      html,
      /<(img|link|iframe|form|button|input)|@import|url\(|fetch\(|XMLHttpRequest|cookie/i,
    );
    assert.doesNotMatch(html, /bet now|play now|deposit|donate|sign up|wager/i);
  }
});

test('the headline says how far a gift has really got', () => {
  const lead = (s: WidgetSummary) => `${widgetText(s).headline} ${widgetText(s).headlineText}`;
  assert.equal(lead(withSpots(0, 50)), '50 kids’ spots paid for. We check them after the season');
  assert.equal(
    lead({ ...withSpots(0, 0), committedCents: 5_000_00, paidCents: 0 }),
    '$5,000 set aside for kids’ sports',
  );
  assert.equal(
    lead({
      ...withSpots(0, 9),
      verifiedSpots: 0,
      verifiedSpotsExact: false,
      verifiedSpotsLabel: 'Fewer than 5',
    }),
    'Fewer than 5 kids’ spots filled and checked',
  );
});

test('the version for strict sites has no script in it', () => {
  assert.doesNotMatch(
    renderWidget(summary, DEFAULT_STYLE, { origin, script: false }),
    /<script|\son\w+=|javascript:/i,
  );
  assert.doesNotMatch(iframeSnippet(origin, 'thimblewick', DEFAULT_STYLE), /allow-scripts|<script/);
});

test('the picture never claims more spots than were checked', () => {
  for (const [verified, awaiting] of [
    [38, 50],
    [0, 0],
    [0, 7],
    [59, 0],
    [61, 0],
    [99, 1],
    [1234, 777],
    [40_001, 3],
  ] as const) {
    const { cells, cellsKey } = widgetText(withSpots(verified, awaiting));
    const perCell = Number(/is ([\d,]+) spots/.exec(cellsKey)?.[1]?.replace(',', '') ?? 1);
    const solid = [...cells].filter((c) => c === 'v').length;
    assert.ok(solid * perCell <= verified, `${verified} checked, but ${solid * perCell} shown`);
    assert.ok(cells.length <= 60);
    assert.ok(cells.length * perCell >= verified + awaiting);
  }
});

test('a small count stays hidden in the picture as well as the text', () => {
  const hidden = {
    ...summary,
    verifiedSpots: 0,
    verifiedSpotsExact: false,
    verifiedSpotsLabel: 'Fewer than 5',
    awaitingSpots: 10,
  };
  const html = renderWidget(hidden, DEFAULT_STYLE, live);
  assert.match(html, /Fewer than 5/);
  assert.doesNotMatch(html.replace(/<style>.*?<\/style>|<script>.*?<\/script>/gs, ''), /class="v"/);
});

test('nothing in a widget address can reach the page', () => {
  const attack = `"><script>alert(1)</script>`;
  const style = readStyle(() => attack);
  assert.deepEqual(style, DEFAULT_STYLE);
  assert.deepEqual(
    readStyle((name) => (name === 'accent' ? '#AABBCC;}body{display:none' : null)),
    DEFAULT_STYLE,
  );
  assert.equal(readStyle((name) => (name === 'accent' ? '#AABBCC' : null)).accent, '#aabbcc');
  const html = renderWidget({ ...summary, sponsor: attack }, DEFAULT_STYLE, live);
  assert.ok(!html.includes('<script>alert'));
});

test('any sponsor color stays visible on light and dark', () => {
  for (const color of ['#ffffff', '#000000', '#ffe600', '#1b1f1d', '#7a7a7a', '#ff00aa', '#003300']) {
    for (const background of ['#ffffff', '#17191b']) {
      const readable = readableOn(color, background);
      assert.ok(contrast(readable, background) >= 3, `${color} became ${readable} on ${background}`);
    }
  }
  assert.equal(readableOn('#0055cc', '#ffffff'), '#0055cc', 'a readable color is left alone');
});

test('snippets carry only what was changed', () => {
  assert.equal(
    scriptSnippet(origin, 'thimblewick', DEFAULT_STYLE),
    '<div data-play2play="thimblewick"></div>\n<script async src="https://play2play.example/embed.js"></script>',
  );
  const style = { ...DEFAULT_STYLE, theme: 'dark', accent: '#3355ff' } as const;
  assert.match(scriptSnippet(origin, 'thimblewick', style), /data-theme="dark" data-accent="#3355ff"/);
  assert.equal(embedPath('thimblewick', style), '/embed/thimblewick?theme=dark&accent=%233355ff');
  assert.match(
    iframeSnippet(origin, 'thimblewick', style),
    /src="https:\/\/play2play\.example\/embed\/thimblewick\?theme=dark&amp;accent=%233355ff&amp;script=off"/,
  );
  assert.deepEqual(
    readStyle((name) => new URLSearchParams('theme=dark&accent=%233355ff').get(name)),
    style,
  );
});
