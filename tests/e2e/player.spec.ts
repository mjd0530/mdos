import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// The music player (D-034, D-035). Uses the fixture album "Test Tones"
// (tests/fixtures/music, added by MDOS_TEST_MUSIC in playwright.config.ts): three
// short tones, the first with lyrics and the second without. Real albums may be listed
// before it, so tests pick it by name.

async function openPlayer(page: Page) {
  await page
    .getByRole('listbox', { name: 'Desktop' })
    .getByRole('option', { name: 'Music', exact: true })
    .focus();
  await page.keyboard.press('Enter');
  return page.getByRole('dialog', { name: 'Music' });
}

/** Open the Test Tones song list from the menu screen (through Albums when there are several). */
async function showTestTones(player: Locator) {
  const screen = player.getByRole('region', { name: 'Screen' });
  await expect(screen.getByRole('heading', { name: 'Music' })).toBeVisible();
  const albumsItem = screen.getByRole('button', { name: /^Albums/ });
  if (await albumsItem.count()) {
    await albumsItem.click();
    await screen.getByRole('button', { name: /^Test Tones/ }).click();
  } else {
    await screen.getByRole('button', { name: /^Songs/ }).click();
  }
  await expect(
    screen.getByRole('heading', { name: 'Test Tones' }),
  ).toBeVisible();
  return screen;
}

/** Close the player with File → Close Window (it has no close button, D-037). */
async function closePlayer(player: Locator) {
  await player.page().getByRole('menuitem', { name: 'File' }).click();
  await player.page().getByRole('menuitem', { name: 'Close Window' }).click();
}

const nowPlaying = (page: Page) =>
  page.getByRole('button', { name: /^Now playing:/ });

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations).toEqual([]);
}

test('plays, skips, pauses and shows lyrics', async ({ page }) => {
  await page.goto('./');
  const player = await openPlayer(page);
  const screen = await showTestTones(player);
  await expect(screen.getByRole('list').getByRole('button')).toHaveCount(3);
  await axe(page);

  await screen.getByRole('button', { name: /Low Tone/ }).click();
  await expect(
    screen.getByRole('heading', { name: 'Now Playing' }),
  ).toBeVisible();
  await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(nowPlaying(page)).toBeVisible();
  // Time moves.
  await expect(screen).not.toContainText('Position 0:00', { timeout: 5000 });

  await player.getByRole('button', { name: 'Next' }).click();
  await expect(screen).toContainText('Middle Tone');
  await expect(screen).toContainText('2 of 3');

  // Space pauses from anywhere in the player (not on a button).
  await screen.click();
  await page.keyboard.press('Space');
  await expect(player.getByRole('button', { name: 'Play' })).toBeVisible();
  await expect(nowPlaying(page)).toHaveCount(0);

  // Skipping while paused moves without starting playback.
  await player.getByRole('button', { name: 'Next' }).click();
  await expect(screen).toContainText('High Tone');
  await expect(player.getByRole('button', { name: 'Play' })).toBeVisible();
  await expect(nowPlaying(page)).toHaveCount(0);

  await player.getByRole('button', { name: 'Previous' }).click();
  await player.getByRole('button', { name: 'Previous' }).click();
  await expect(screen).toContainText('Low Tone');
  await player.getByRole('button', { name: 'Play' }).click();
  await screen.getByRole('button', { name: /^Lyrics/ }).click();
  await expect(screen.getByRole('heading', { name: 'Lyrics' })).toBeVisible();
  await expect(screen).toContainText('Placeholder lyrics');
  await axe(page);
});

test('Artists drills down to an artist, their albums and songs', async ({
  page,
}) => {
  await page.goto('./');
  const player = await openPlayer(page);
  const screen = player.getByRole('region', { name: 'Screen' });
  await screen.getByRole('button', { name: /^Artists/ }).click();
  await expect(screen.getByRole('heading', { name: 'Artists' })).toBeVisible();
  // Real albums are Mixed Solution's; the fixture album's artist is MDOS.
  await expect(
    screen.getByRole('button', { name: /^Mixed Solution/ }),
  ).toBeVisible();
  await screen.getByRole('button', { name: /^MDOS/ }).click();
  await expect(screen.getByRole('heading', { name: 'MDOS' })).toBeVisible();
  await expect(screen.getByRole('list').getByRole('button')).toHaveCount(1);
  await screen.getByRole('button', { name: /^Test Tones/ }).click();
  await expect(
    screen.getByRole('heading', { name: 'Test Tones' }),
  ).toBeVisible();
  await expect(screen.getByRole('list').getByRole('button')).toHaveCount(3);
  await axe(page);

  // Back climbs the same way.
  await player.getByRole('button', { name: 'Back' }).click();
  await expect(screen.getByRole('heading', { name: 'MDOS' })).toBeVisible();
  await player.getByRole('button', { name: 'Back' }).click();
  await expect(screen.getByRole('heading', { name: 'Artists' })).toBeVisible();
});

test('it has no window frame and moves by its own grip', async ({
  page,
}, info) => {
  await page.goto('./');
  const player = await openPlayer(page);
  // Free-standing (D-035): no System 7 title bar boxes, just the player's own controls.
  await expect(player.getByRole('button', { name: /^Zoom / })).toHaveCount(0);
  // No close box either: it closes by dragging to the Trash or File → Close Window.
  await expect(player.getByRole('button', { name: /^Close/ })).toHaveCount(0);
  test.skip(
    info.project.name === 'mobile',
    'Phones centre it; nothing to move',
  );
  const before = await player.boundingBox();
  await player.getByRole('button', { name: 'Move Music' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  const after = await player.boundingBox();
  expect(after?.x).toBeGreaterThan(before?.x ?? 0);
  expect(after?.y).toBeGreaterThan(before?.y ?? 0);
});

test.describe('mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse drags on desktop only');

  test('dragging the player onto the Trash closes it', async ({ page }) => {
    await page.goto('./');
    const player = await openPlayer(page);
    await player.getByRole('button', { name: 'Play' }).click();
    await expect(nowPlaying(page)).toBeVisible();

    // Grab the body by its right edge, clear of the screen and wheel.
    const box = await player.boundingBox();
    const trash = page
      .getByRole('listbox', { name: 'Desktop' })
      .getByRole('option', { name: 'Trash', exact: true });
    const target = await trash.boundingBox();
    if (!box || !target) throw new Error('not on screen');
    const from = { x: box.x + box.width - 8, y: box.y + box.height / 2 };
    const to = {
      x: target.x + target.width / 2,
      y: target.y + target.height / 2,
    };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) {
      await page.mouse.move(
        from.x + ((to.x - from.x) * i) / 6,
        from.y + ((to.y - from.y) * i) / 6,
      );
    }
    // While over the Trash the player turns see-through and the Trash highlights.
    await expect(player).toHaveAttribute('data-over-trash', 'true');
    await page.mouse.up();

    await expect(player).toHaveCount(0);
    await expect(nowPlaying(page)).toHaveCount(0);
    await expect(page.getByText('Music window closed')).toBeAttached();

    // It reopens where it was before the drag, not over the Trash.
    const reopened = await (await openPlayer(page)).boundingBox();
    expect(Math.round(reopened?.x ?? -1)).toBe(Math.round(box.x));
    expect(Math.round(reopened?.y ?? -1)).toBe(Math.round(box.y));
  });
});

test('music keeps playing behind other windows and stops when closed', async ({
  page,
}) => {
  await page.goto('./');
  const player = await openPlayer(page);
  await player.getByRole('button', { name: 'Play' }).click();
  await expect(nowPlaying(page)).toBeVisible();

  // Open another window over it (on phones it hides the player completely).
  await page
    .getByRole('listbox', { name: 'Desktop' })
    .getByRole('option', { name: 'Read Me', exact: true })
    .focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Read Me' })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(nowPlaying(page)).toBeVisible();

  // The menu-bar note brings the player back to the front.
  await nowPlaying(page).click();
  await closePlayer(player);
  await expect(nowPlaying(page)).toHaveCount(0);
});

test('menus and keyboard', async ({ page }) => {
  await page.goto('./');
  let player = await openPlayer(page);
  const screen = player.getByRole('region', { name: 'Screen' });
  await expect(screen.getByRole('heading', { name: 'Music' })).toBeVisible();
  await axe(page);

  // One album opens straight to its songs; several go through Albums.
  const albumsItem = screen.getByRole('button', { name: /^Albums/ });
  if (await albumsItem.count()) {
    await albumsItem.click();
    await screen.getByRole('button', { name: /^Test Tones/ }).click();
  } else {
    await screen.getByRole('button', { name: /^Songs/ }).click();
  }
  await expect(
    screen.getByRole('heading', { name: 'Test Tones' }),
  ).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(
    screen.getByRole('heading', { name: 'Now Playing' }),
  ).toBeVisible();
  await expect(screen).toContainText('3 of 3');
  await expect(screen).toContainText('High Tone');
  await expect(nowPlaying(page)).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(
    screen.getByRole('heading', { name: 'Test Tones' }),
  ).toBeVisible();
  while (!(await screen.getByRole('heading', { name: 'Music' }).count())) {
    await player.getByRole('button', { name: 'Back' }).click();
  }

  await closePlayer(player);
  player = await openPlayer(page);
  await expect(player.getByRole('region', { name: 'Screen' })).toBeVisible();
});

test('the plain music page has a player for every song', async ({ page }) => {
  await page.goto('./plain/');
  await page.getByRole('link', { name: 'Music', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Music');
  const album = page.locator('section', {
    has: page.getByRole('heading', { name: 'Test Tones' }),
  });
  await expect(album.locator('audio')).toHaveCount(3);
  const src = await album.locator('audio').first().getAttribute('src');
  const response = await page.request.get(src ?? '');
  expect(response.ok()).toBe(true);
  await axe(page);
});

test('it passes axe on the Black & White display', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'mikeos:settings',
      JSON.stringify({ state: { display: 'bw' }, version: 1 }),
    ),
  );
  await page.goto('./');
  const player = await openPlayer(page);
  await player.getByRole('button', { name: 'Play' }).click();
  await axe(page);
});

test('a song that fails to load says so', async ({ page }) => {
  await page.route('**/*.m4a', (route) => route.abort());
  await page.goto('./');
  const player = await openPlayer(page);
  const screen = await showTestTones(player);
  await screen.getByRole('button', { name: /Low Tone/ }).click();
  await expect(screen.getByText("Low Tone couldn't be played.")).toBeVisible();
  await expect(player.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('Space plays straight after opening, without clicking first', async ({
  page,
}) => {
  await page.goto('./');
  const player = await openPlayer(page);
  await expect(player.getByRole('button', { name: 'Play' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(nowPlaying(page)).toBeVisible();
});

test('Play tries again after a song fails to load', async ({ page }) => {
  let requests = 0;
  await page.route(/\.(m4a|mp3)(\?|$)/, (route) => {
    requests++;
    return route.abort();
  });
  await page.goto('./');
  const player = await openPlayer(page);
  const screen = await showTestTones(player);
  await screen.getByRole('button', { name: /Low Tone/ }).click();
  await expect(screen).toContainText("couldn't be played");
  const before = requests;
  await player.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => requests).toBeGreaterThan(before);
  await expect(screen).toContainText("couldn't be played");
});

test('the player opens clear of the windows on the left', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'cascading windows');
  await page.goto('./');
  const player = await (await openPlayer(page)).boundingBox();
  expect(player?.x).toBeGreaterThan(600);
});
