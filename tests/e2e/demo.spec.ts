import { expect, test, type Page } from '@playwright/test';

const PAGES = [
  '/',
  '/club',
  '/club/register',
  '/club/ask',
  '/sponsor',
  '/sponsor/fund',
  '/admin',
  '/widget',
  '/proof/thimblewick',
  '/proof/larkspar',
  '/proof/moonquill',
];

const task = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) });

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
});

test('every page opens without a login, has one main heading and fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of PAGES) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveCount(1);
    await expect(page.locator('input[type="password"], input[type="email"]'), path).toHaveCount(0);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(spill, `${path} is wider than the screen`).toBeLessThanOrEqual(0);
  }
});

test('a gift goes from a sponsor to checked spots in the widget', async ({ page }) => {
  await page.goto('/sponsor');
  await expect(page.getByRole('heading', { name: '38 kids’ spots filled and checked' })).toBeVisible();
  await page.getByRole('link', { name: 'Fund more spots' }).click();

  await page.getByRole('button', { name: /Softball in Arizona/ }).click();
  await expect(page.getByText('Spring 2027 softball, Arizona')).toBeVisible();
  await page.getByRole('button', { name: 'Commit $2,800' }).click();
  await expect(page.getByRole('heading', { name: '$2,800 committed' })).toBeVisible();
  await page.getByRole('link', { name: 'Release it as an admin' }).click();

  const club = 'Juniper Mesa Softball';
  await expect(task(page, club)).toContainText(
    'Theo approved it on Dec 15, so Dana has to release the money.',
  );
  await task(page, club).getByRole('button', { name: 'Release $2,800 (simulated)' }).click();
  await page.getByRole('link', { name: `Count as ${club}` }).click();

  await expect(page.getByLabel('You are')).toHaveValue(/org_/);
  await page.getByRole('button', { name: 'One fewer: Spots filled' }).click();
  await page.getByRole('button', { name: 'Send the count' }).click();
  await expect(page.getByText('You counted 19 of 20.')).toBeVisible();
  await page.getByRole('link', { name: 'Go to Admin' }).click();

  await expect(task(page, club)).toContainText('$140 for 1 empty spot goes back to the fund.');
  await task(page, club).getByRole('button', { name: 'Confirm the count' }).click();
  await page.getByRole('link', { name: 'See the widget' }).click();
  await expect(page.frameLocator('iframe').getByText('57 kids’ spots filled and checked')).toBeVisible();

  await page.goto('/admin');
  await page.getByRole('button', { name: 'Books' }).click();
  await expect(page.getByText('Pass:')).toHaveCount(6);
  await expect(page.getByText('Problem:')).toHaveCount(0);
});

test('a new club registers, asks, gets checked and gets approved', async ({ page }) => {
  await page.goto('/club');
  await page.getByRole('link', { name: 'Register a new club' }).click();
  await page.getByLabel('Club name').fill('Fernhollow Hockey');
  await page.getByRole('radio', { name: 'Nonprofit club or league' }).check();
  await page.getByRole('checkbox', { name: 'Hockey' }).check();
  await page.getByRole('textbox', { name: 'City' }).fill('Fernhollow');
  await page.getByLabel('State').selectOption('Michigan');
  await page.getByLabel('Every coach has passed a background check').check();
  await page.getByRole('radio', { name: 'No', exact: true }).check();
  await page.getByRole('button', { name: 'Register club' }).click();
  await expect(page.getByText('Club registered. An admin checks it next.')).toBeVisible();

  await page.getByRole('link', { name: 'Ask for scholarships' }).click();
  await page.getByRole('textbox', { name: 'How many spots?' }).fill('12');
  await page.getByLabel('Cost of one spot for the season').fill('250');
  await page.getByRole('button', { name: 'Ask for $3,000' }).click();
  await expect(page.getByText('An admin is reviewing this.')).toBeVisible();
  await page.getByRole('link', { name: 'Go to Admin' }).click();

  await expect(page.getByText('No money from gambling companies.')).toBeVisible();
  await task(page, 'Fernhollow Hockey').getByRole('button', { name: 'Verify club' }).click();
  await task(page, 'Fernhollow Hockey').getByRole('button', { name: 'Approve' }).click();
  await expect(
    page.getByText('Approved, and a gift already covers it. Theo can release the money.'),
  ).toBeVisible();

  await page.reload();
  await page.goto('/club');
  await expect(page.getByLabel('You are').locator('option:checked')).toHaveText('Fernhollow Hockey');
  await expect(page.getByText('Fully funded. An admin releases the money next.')).toBeVisible();
});

test('a mistake is explained next to the field, and the field gets the cursor', async ({ page }) => {
  await page.goto('/club/register');
  await page.getByRole('button', { name: 'Register club' }).click();
  await expect(page.getByText('Enter your club name.')).toBeVisible();
  await expect(page.getByLabel('Club name')).toBeFocused();
  await page.getByLabel('Club name').fill('Call 312-555-0142');
  await page.getByRole('button', { name: 'Register club' }).click();
  await expect(page.getByText('without phone numbers or dates')).toBeVisible();

  await page.goto('/club/ask');
  await page.getByRole('textbox', { name: 'How many spots?' }).fill('3');
  await page.getByLabel('Cost of one spot for the season').fill('100');
  await page.getByRole('button', { name: 'Ask for $300' }).click();
  await expect(page.getByText('A smaller number could point to one child.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'How many spots?' })).toBeFocused();
});

test('declining always gives a reason, and the club sees it', async ({ page }) => {
  await page.goto('/admin');
  const request = task(page, 'Port Ellery Swim Club');
  await request.getByRole('button', { name: 'Decline' }).click();
  await request.getByRole('button', { name: 'The cost per spot is higher than we can support.' }).click();
  await expect(page.getByText('Declined. Port Ellery Swim Club can see why and ask again.')).toBeVisible();
  await page.goto('/club');
  await page.getByLabel('You are').selectOption('Port Ellery Swim Club');
  await expect(
    page.getByText('The cost per spot is higher than we can support. You can ask again.'),
  ).toBeVisible();
});

test('a sportsbook isn’t offered clubs that refuse gambling money', async ({ page }) => {
  await page.goto('/sponsor');
  await page.getByLabel('You are').selectOption('Larkspar Sportsbook');
  await page.getByRole('link', { name: 'Fund more spots' }).click();
  await expect(page.getByRole('button', { name: /Softball in Arizona/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Volleyball in Pennsylvania/ })).toHaveCount(0);
  await expect(page.getByText('1 more request is from clubs that don’t take gambling money')).toBeVisible();
});

test('the audit log shows every step and can be downloaded', async ({ page }) => {
  await page.goto('/admin');
  await task(page, 'Bramble Hollow Tennis').first().getByRole('button', { name: 'Verify club' }).click();
  await page.getByRole('button', { name: 'Audit log' }).click();
  await expect(page.getByRole('heading', { name: '65 records, all intact' })).toBeVisible();
  await expect(page.getByText('Verified Bramble Hollow Tennis.')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download as CSV' }).click();
  expect((await download).suggestedFilename()).toBe('play2play-audit-log.csv');
});

test('starting over puts the demo back', async ({ page }) => {
  await page.goto('/admin');
  await task(page, 'Cinder Creek Track Club').getByRole('button', { name: 'Confirm the count' }).click();
  await expect(page.getByRole('heading', { name: 'Counts to check' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByRole('heading', { name: 'Counts to check' })).toBeVisible();
});

test('the tagline fits inside the field at every size', async ({ page }) => {
  for (const width of [320, 390, 768, 859, 860, 1024, 1280, 1680]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const spill = await page.evaluate(() => {
      const field = document.querySelector('.pitch')!.getBoundingClientRect();
      const circle = document.querySelector('.pitch-line button')!.getBoundingClientRect();
      const wide = window.innerWidth >= 860;
      return ['.pitch-ours', '.pitch-theirs'].map((name) => {
        const range = document.createRange();
        range.selectNodeContents(document.querySelector(name)!);
        const text = range.getBoundingClientRect();
        const isOurs = name === '.pitch-ours';
        // Sideways on a big screen: stay clear of the center circle. Stacked on a phone: above or below it.
        const clear = wide
          ? isOurs
            ? circle.left - text.right
            : text.left - circle.right
          : isOurs
            ? circle.top - text.bottom
            : text.top - circle.bottom;
        return { name, right: Math.round(field.right - 18 - text.right), clear: Math.round(clear) };
      });
    });
    for (const part of spill) {
      expect(part.right, `${width}px: ${JSON.stringify(spill)}`).toBeGreaterThanOrEqual(0);
      expect(part.clear, `${width}px: ${JSON.stringify(spill)}`).toBeGreaterThanOrEqual(0);
    }
  }
});

test('the landing page tells the story when you press play', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Play: how a gift becomes spots, in four steps' }).click();
  await expect(page.getByText('A game studio sets aside $5,000.')).toBeVisible();
  await expect(page.getByText('A different person pays.')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Play it again' })).toBeVisible();
  await page.getByRole('link', { name: 'Try the demo' }).click();
  await page.getByRole('link', { name: /Be the sponsor/ }).click();
  await expect(page.getByRole('heading', { name: 'Your impact' })).toBeVisible();
});
