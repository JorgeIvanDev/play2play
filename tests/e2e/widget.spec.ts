import { expect, test } from '@playwright/test';

test('the builder changes the preview and the snippet together', async ({ page }) => {
  await page.goto('/widget');
  const snippet = page.locator('pre');
  await expect(snippet).toContainText('<div data-play2play="thimblewick"></div>');
  await page.getByRole('radio', { name: 'Strip' }).check();
  await page.getByRole('radio', { name: 'Dark' }).check();
  await page.getByRole('radio', { name: 'Blue' }).check();
  await expect(snippet).toContainText('data-layout="strip" data-theme="dark" data-accent="#2456c7"');
  await expect(page.frameLocator('iframe').locator('main.strip')).toBeVisible();

  await page.getByRole('button', { name: 'No script' }).click();
  await expect(snippet).toContainText('<iframe src=');
  await expect(snippet).toContainText('script=off');
  await page.getByRole('button', { name: 'Mobile app' }).click();
  await expect(snippet).toContainText('/api/v1/widgets/thimblewick');
});

test('the copied snippet works on somebody else’s site', async ({ page, baseURL }) => {
  // A page on another address, holding only what a sponsor would paste.
  await page.route('https://sponsor.example/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><title>Sponsor</title><body style="margin:0"><h1>Our site</h1>
        <div data-play2play="larkspar" data-accent="#2456c7"></div>
        <div data-play2play="larkspar" data-layout="strip"></div>
        <div data-play2play="Not a key"></div>
        <script async src="${baseURL}/embed.js"></script>`,
    }),
  );
  await page.goto('https://sponsor.example/');
  await expect(page.locator('iframe')).toHaveCount(2);
  const card = page.frameLocator('iframe').first();
  await expect(card.getByText('45 kids’ spots filled and checked')).toBeVisible();
  await expect(card.getByText('This gift is fixed. Playing more doesn’t change it.')).toBeVisible();
  await expect(card.getByRole('link', { name: 'See the proof' })).toHaveAttribute(
    'href',
    /\/proof\/larkspar$/,
  );

  // The frame sizes itself to the widget, with nothing cut off and nothing spare.
  for (const [index, frame] of (await page.locator('iframe').all()).entries()) {
    const inside = page.frameLocator('iframe').nth(index).locator('main');
    await expect
      .poll(async () => {
        const [outer, inner] = [await frame.boundingBox(), await inside.boundingBox()];
        return Math.abs(outer!.height - inner!.height);
      })
      .toBeLessThanOrEqual(1);
  }
});

test('the made-up game site shows what this visitor just did', async ({ page }) => {
  await page.goto('/admin');
  await page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: 'Marlow Bay Soccer', exact: true }) })
    .getByRole('button', { name: /Release/ })
    .click();
  await page.goto('/partner-demo.html');
  await expect(page.frameLocator('iframe').getByText('$14,940 of $20,000 paid to clubs')).toBeVisible();
});

test('the widget can’t send anything anywhere', async ({ request }) => {
  const live = await request.get('/embed/thimblewick');
  expect(live.status()).toBe(200);
  const policy = live.headers()['content-security-policy']!;
  expect(policy).toContain("default-src 'none'");
  expect(policy).not.toContain('connect-src');
  expect(policy).not.toContain('frame-ancestors');
  expect(live.headers()['set-cookie']).toBeUndefined();

  const strict = await request.get('/embed/thimblewick?script=off');
  expect(await strict.text()).not.toContain('<script');
  expect(strict.headers()['content-security-policy']).toContain("script-src 'none'");
  expect((await request.get('/embed/nobody')).status()).toBe(404);
});

test('only the widget can be put inside another site', async ({ request }) => {
  for (const path of ['/', '/admin', '/proof/thimblewick']) {
    const response = await request.get(path);
    expect(response.headers()['content-security-policy'], path).toContain("frame-ancestors 'self'");
  }
});

test('the API gives the same numbers as the widget, to any app', async ({ request }) => {
  const response = await request.get('/api/v1/widgets/thimblewick');
  expect(response.headers()['access-control-allow-origin']).toBe('*');
  const body = await response.json();
  expect(body).toMatchObject({
    version: 1,
    key: 'thimblewick',
    simulated: true,
    committedCents: 2_000_000,
    paidCents: 1_110_000,
    verifiedSpots: 38,
    awaitingSpots: 50,
  });
  expect(body.proofUrl).toMatch(/\/proof\/thimblewick$/);
  expect(JSON.stringify(body)).not.toContain('Marlow');
  expect((await request.get('/api/v1/widgets/nobody')).status()).toBe(404);
});
