import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { isPhone } from './device.ts';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const desktopIcons = (page: Page) =>
  page.getByRole('listbox', { name: 'Desktop' });
const icon = (page: Page, name: string) =>
  desktopIcons(page).getByRole('option', { name, exact: true });

/** The pet's saved name (it's picked at random when it hatches). */
const petName = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('mikeos:pet') ?? '{}').state?.pet
        ?.name as string | undefined,
  );

const DAY = 24 * 60 * 60 * 1000;

/** Save a pet as if hatched earlier, last seen `awayMs` ago. */
async function seedPet(
  page: Page,
  awayMs: number,
  meters = 80,
  extra: Record<string, unknown> = {},
) {
  await page.addInitScript(
    ({ awayMs, meters, extra }) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const seen = Date.now() - awayMs;
      localStorage.setItem(
        'mikeos:pet',
        JSON.stringify({
          state: {
            pet: {
              species: 'dino',
              name: 'Pebble',
              egg: 4,
              born: seen - 2 * 86_400_000,
              updated: seen,
              hunger: meters,
              happiness: meters,
              energy: meters,
              health: 100,
              napping: false,
              ...extra,
            },
            litter: Array.from(
              { length: Number(extra.poops ?? 0) },
              (_, i) => ({ x: 0.2 + i * 0.2, y: 0.5 }),
            ),
            eggAt: null,
            sound: true,
            departed: null,
          },
          version: 1,
        }),
      );
    },
    { awayMs, meters, extra },
  );
}

/** The pet on the desktop (a button named for it and its mood). */
const petOnDesktop = (page: Page, name: string | RegExp = /./) =>
  page.getByRole('button', {
    name: typeof name === 'string' ? new RegExp(`^${name} the `) : name,
  });

/** What the pet's description says about its meters. */
const meters = async (page: Page, name: string) => {
  const id = await petOnDesktop(page, name).getAttribute('aria-describedby');
  return page.locator(`[id="${id}"]`);
};

/** Choose from the pet's menu (opened from the keyboard, or a tap on phones). */
async function choose(page: Page, name: string, item: string, phone = false) {
  const pet = petOnDesktop(page, name);
  if (phone) {
    await pet.tap();
  } else {
    await pet.focus();
    await page.keyboard.press('Enter');
  }
  await page
    .getByRole('menu', { name })
    .getByRole('menuitem', { name: item })
    .click();
}

async function hatch(page: Page, phone: boolean) {
  const egg = icon(page, 'Egg');
  await expect(egg).toBeVisible();
  if (phone) {
    await egg.tap();
  } else {
    await egg.focus();
    await page.keyboard.press('Enter');
  }
  await expect.poll(() => petName(page)).toBeTruthy();
  const name = (await petName(page))!;
  const pet = petOnDesktop(page, name);
  await expect(pet).toBeVisible();
  return { name, pet };
}

test.beforeEach(async ({ page }) => {
  // The pet stands still and hatching and goodbyes skip their animations.
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('an egg hatches into a pet on the desktop that you can feed and play with', async ({
  page,
}, testInfo) => {
  const phone = isPhone(testInfo);
  await page.goto('./');
  const { name, pet } = await hatch(page, phone);
  await expect(icon(page, 'Egg')).toHaveCount(0);
  // It lives on the desktop, not in a window.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  if (!phone) await expect(pet).toBeFocused();
  await expect(await meters(page, name)).toContainText(
    'Hunger 100 of 100, well fed. Happiness 100 of 100',
  );
  expect(
    (await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations,
  ).toEqual([]);

  // Its menu has the care actions; axe checks it open too.
  if (phone) await pet.tap();
  else await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name });
  await expect(menu.getByRole('menuitem', { name: 'Feed' })).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations,
  ).toEqual([]);
  // Full up: it eats anyway, says so, and puts on a little weight.
  await menu.getByRole('menuitem', { name: 'Feed' }).click();
  await expect(
    page.getByText(`${name} is stuffed.`, { exact: false }),
  ).toBeAttached();
  if (!phone) await expect(pet).toBeFocused();

  await choose(page, name, 'Play', phone);
  await expect(page.getByText(`${name} chases the ball.`)).toBeAttached();
  await expect(await meters(page, name)).toContainText(
    'Energy 85 of 100, full of beans',
  );
});

test('meters keep draining while the tab is closed', async ({ page }) => {
  await seedPet(page, 10 * 60 * 60 * 1000, 100);
  await page.goto('./');
  // 10 hours at 4 an hour.
  await expect(await meters(page, 'Pebble')).toContainText('Hunger 60 of 100');
});

test('the pet and its Sound choice are still there after a reload and Reset Desktop', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'desktop menus');
  await page.goto('./');
  const { name } = await hatch(page, false);
  await choose(page, name, 'Turn Sound Off');

  await page.getByRole('menuitem', { name: 'Special' }).click();
  await page.getByRole('menuitem', { name: 'Reset Desktop…' }).click();
  await page
    .getByRole('dialog', { name: 'Reset the desktop?' })
    .getByRole('button', { name: 'Reset' })
    .click();
  await page.reload();
  await expect(petOnDesktop(page, name)).toBeAttached();
  await expect(icon(page, 'Egg')).toHaveCount(0);
  // Reset forgets the visit, so the Read Me opens on top: close it first.
  await page.keyboard.press('Escape');
  await petOnDesktop(page, name).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('menuitem', { name: 'Turn Sound On' }),
  ).toBeVisible();
});

test('Say goodbye asks first, with Cancel as the default', async ({ page }) => {
  await seedPet(page, 0);
  await page.goto('./');
  const pet = petOnDesktop(page, 'Pebble');
  await pet.focus();
  await page.keyboard.press('Shift+F10');
  await page
    .getByRole('menu', { name: 'Pebble' })
    .getByRole('menuitem', { name: 'Say goodbye…' })
    .click();

  const ask = page.getByRole('dialog', { name: 'Say goodbye to Pebble?' });
  await expect(ask).toBeVisible();
  await expect(ask.getByRole('button', { name: 'Cancel' })).toBeFocused();
  expect(
    (await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations,
  ).toEqual([]);
  await page.keyboard.press('Enter');
  await expect(ask).toBeHidden();
  await expect(pet).toBeAttached();

  await choose(page, 'Pebble', 'Say goodbye…');
  await ask.getByRole('button', { name: 'Goodbye' }).click();
  await expect(pet).toHaveCount(0);
  await expect(
    page.getByText('Pebble floated off. Bye, Pebble!'),
  ).toBeAttached();
  // The next egg turns up a little later, or straight away on the next visit.
  await expect(icon(page, 'Egg')).toHaveCount(0);
  await page.reload();
  await expect(icon(page, 'Egg')).toBeVisible();
});

test('dragging the pet onto the Trash asks to say goodbye', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'phones have no free desktop to drag on');
  await seedPet(page, 0);
  await page.goto('./');
  const pet = petOnDesktop(page, 'Pebble');
  const trash = icon(page, 'Trash');
  await expect(pet).toBeVisible();
  await expect(trash).toBeVisible();
  const from = await pet.boundingBox();
  const to = await trash.boundingBox();
  if (!from || !to) throw new Error('not on screen');
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const end = { x: to.x + to.width / 2, y: to.y + 16 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(
      start.x + ((end.x - start.x) * i) / 8,
      start.y + ((end.y - start.y) * i) / 8,
    );
  }
  await page.mouse.up();
  const ask = page.getByRole('dialog', { name: 'Say goodbye to Pebble?' });
  await expect(ask).toBeVisible();
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await expect(pet).toBeVisible();
});

test('after days alone it runs off gently, leaves a note, and a new egg appears', async ({
  page,
}) => {
  await seedPet(page, 6 * DAY);
  await page.goto('./');
  const note = page.getByRole('dialog', {
    name: 'Pebble went off to explore',
  });
  await expect(note.getByText(/It left you a note/)).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations,
  ).toEqual([]);
  await note.getByRole('button', { name: 'OK' }).click();
  await expect(note).toBeHidden();
  await expect(icon(page, 'Egg')).toBeVisible();
  await expect(petOnDesktop(page, 'Pebble')).toHaveCount(0);
});

test('the pet can be renamed from its menu', async ({ page }, testInfo) => {
  await seedPet(page, 0);
  await page.goto('./');
  await choose(page, 'Pebble', 'Rename…', isPhone(testInfo));
  const form = page.getByRole('dialog', { name: 'Rename Pebble' });
  const field = form.getByRole('textbox', { name: 'Name' });
  await expect(field).toBeFocused();
  await field.fill('Rex Jr');
  await page.keyboard.press('Enter');
  await expect(form).toHaveCount(0);
  await expect(petOnDesktop(page, 'Rex Jr')).toBeAttached();
});

test('poops go in the Trash: by Delete, by dragging, or with Clean Up', async ({
  page,
}, testInfo) => {
  const phone = isPhone(testInfo);
  await seedPet(page, 0, 80, { poops: 3, hygiene: 40, digest: 3 });
  await page.goto('./');
  const poops = page.getByRole('button', { name: 'Poop' });
  await expect(poops).toHaveCount(3);
  expect(
    (await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations,
  ).toEqual([]);

  // Keyboard (or a tap on phones).
  if (phone) await poops.first().tap();
  else {
    await poops.first().focus();
    await page.keyboard.press('Delete');
  }
  await expect(poops).toHaveCount(2);
  await expect(page.getByText('In the Trash. 2 more to go.')).toBeAttached();

  if (!phone) {
    const from = await poops.first().boundingBox();
    const to = await icon(page, 'Trash').boundingBox();
    if (!from || !to) throw new Error('not on screen');
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(
        from.x + ((to.x + to.width / 2 - from.x) * i) / 8,
        from.y + ((to.y + 16 - from.y) * i) / 8,
      );
    }
    await page.mouse.up();
    await expect(poops).toHaveCount(1);
  }

  await choose(page, 'Pebble', 'Clean Up', phone);
  await expect(poops).toHaveCount(0);
  await expect(page.getByText('All clean! Pebble feels fresh.')).toBeAttached();
});

test('its name, age and meters show on hover, on focus and in its menu', async ({
  page,
}, testInfo) => {
  await seedPet(page, 0);
  await page.goto('./');
  const pet = petOnDesktop(page, 'Pebble');
  const life = page.getByText('Pebble, Kid, 2 days old', { exact: true });
  const hygiene = page.getByText('Hygiene', { exact: true });
  await expect(pet).toBeVisible();
  await expect(life).toHaveCount(0);
  await expect(hygiene).toHaveCount(0);

  // Phones have no hover: one tap opens the menu, which starts with the same details.
  if (isPhone(testInfo)) {
    await pet.tap();
    const menu = page.getByRole('menu', { name: 'Pebble' });
    await expect(menu).toBeVisible();
    await expect(life).toBeVisible();
    await expect(hygiene).toBeVisible();
    return;
  }

  await pet.hover();
  await expect(life).toBeVisible();
  await expect(hygiene).toBeVisible();
  await page.mouse.move(2, 400);
  await expect(life).toHaveCount(0);
  await expect(hygiene).toHaveCount(0);

  await page.keyboard.press('Tab'); // the next focus counts as the keyboard's
  await pet.focus();
  await expect(life).toBeVisible();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'Pebble' });
  await expect(menu.getByText('Hunger', { exact: true })).toBeVisible();
  // Only the menu's copy now.
  await expect(life).toHaveCount(1);
  expect(
    (await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations,
  ).toEqual([]);
});

test('its details stay on screen at the edge of the desktop', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'no hover on phones');
  // The longest details: a 16-letter name, grown up and a bit round.
  // Saved when growing up took 72 hours, it's still grown up (D-042).
  await seedPet(page, 0, 80, {
    name: 'WWWWWWWWWWWWWWWW',
    growth: 72,
    weight: 100,
  });
  await page.goto('./');
  const pet = petOnDesktop(page, 'WWWWWWWWWWWWWWWW');
  const size = page.viewportSize()!;
  for (const x of [4, size.width - 4]) {
    const from = (await pet.boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, 30, { steps: 8 });
    await page.mouse.up();
    await page.mouse.move(size.width / 2, size.height - 10);
    await pet.hover();
    const life = page.getByText(/^WWWWWWWWWWWWWWWW, Grown-up/);
    await expect(life).toBeVisible();
    const box = (await life.boundingBox())!;
    const bar = (await page.getByRole('menubar').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  }
});

test('its details open whole when it walks under a still pointer', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'no hover on phones');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // Every stroll goes up and to the left.
  await page.addInitScript(() => {
    Math.random = () => 0.31;
  });
  await seedPet(page, 0);
  await page.goto('./');
  const pet = petOnDesktop(page, 'Pebble');
  const { width, height } = page.viewportSize()!;
  // Put it down at the right edge, and leave it alone until it sets off.
  const from = (await pet.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(width - 4, height / 2, { steps: 8 });
  await page.mouse.up();
  await page.mouse.move(width / 2, 60);
  await pet.blur(); // it holds still while it has focus
  const walking = () =>
    pet.evaluate((el) => el.parentElement!.style.transition.includes('left'));
  await expect.poll(walking, { intervals: [50] }).toBe(true);
  // The pointer is over it without having moved. Measured at once: the walk ends by itself.
  const right = await pet.evaluate(async (el) => {
    el.dispatchEvent(
      new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }),
    );
    await new Promise((done) => setTimeout(done, 100));
    const card = el.parentElement!.querySelector('[class*="card"]');
    return card?.getBoundingClientRect().right;
  });
  expect(right).toBeLessThanOrEqual(width);
  expect(await walking()).toBe(false);
});

test('its age is up to date after the computer has slept', async ({
  page,
}, testInfo) => {
  await page.clock.install();
  await seedPet(page, 0);
  await page.goto('./');
  const pet = petOnDesktop(page, 'Pebble');
  await expect(pet).toBeVisible();
  // A day goes by without a timer firing.
  await page.clock.setSystemTime(Date.now() + DAY);
  if (isPhone(testInfo)) await pet.tap();
  else await pet.hover();
  await expect(
    page.getByText('Pebble, Kid, 3 days old', { exact: true }),
  ).toBeVisible();
});

test('a snack turns up and the pet eats it', async ({ page }, testInfo) => {
  // Keep the pet still and drop the snack well left of it. Left to chance, the pet can
  // walk over the snack, or eat it first, before the tap gets there.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.clock.install();
  await seedPet(page, 0, 50);
  await page.goto('./');
  await expect(petOnDesktop(page, 'Pebble')).toBeVisible();
  await page.clock.runFor(35_000);
  const treat = page.getByRole('button', { name: /^(Snack|Ball)$/ });
  await expect(treat).toHaveCount(1);
  if (isPhone(testInfo)) await treat.tap();
  else {
    await treat.focus();
    await page.keyboard.press('Enter');
  }
  await expect(treat).toHaveCount(0);
  await expect(
    page.getByText(/Pebble (munches the snack|chases the ball)/),
  ).toBeAttached();
});

test('a ball never lands under a still pet, where a tap would miss it', async ({
  page,
}, testInfo) => {
  test.skip(!isPhone(testInfo), 'phones have one strip of ground to share');
  // Left alone, this drops it right where the pet stands.
  await page.addInitScript(() => {
    Math.random = () => 0.853;
  });
  await page.clock.install();
  await seedPet(page, 0, 50);
  await page.goto('./');
  await expect(petOnDesktop(page, 'Pebble')).toBeVisible();
  await page.clock.runFor(35_000);
  const ball = page.getByRole('button', { name: 'Ball' });
  await expect(ball).toHaveCount(1);
  await ball.tap({ timeout: 5000 });
  await expect(ball).toHaveCount(0);
  await expect(page.getByText('Pebble chases the ball.')).toBeAttached();
});

test('feeding it a desktop icon puts the icon in the Trash', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'desktop context menus');
  await seedPet(page, 0, 50);
  await page.goto('./');
  const weather = icon(page, 'Weather');
  await weather.focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('menuitem', { name: 'Feed to Pebble' }).click();
  await expect(weather).toHaveCount(0);
  await expect(
    page.getByText(
      "Pebble ate Weather. It's in the Trash: Put Away brings it back.",
    ),
  ).toBeAttached();

  // The Trash and the egg are never on the menu.
  await icon(page, 'Trash').focus();
  await page.keyboard.press('Shift+F10');
  await expect(
    page.getByRole('menuitem', { name: 'Feed to Pebble' }),
  ).toHaveCount(0);
});

test('the egg can go in the Trash; emptying it throws the egg out and a new one turns up', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'desktop keyboard and menu bar');
  await page.clock.install();
  await page.goto('./');
  const trashWindow = page.getByRole('dialog', { name: 'Trash' });

  // In, and back out with Put Away.
  await icon(page, 'Egg').focus();
  await page.keyboard.press('Delete');
  await expect(icon(page, 'Egg')).toHaveCount(0);
  await expect(page.getByText('Egg moved to Trash')).toBeAttached();
  await icon(page, 'Trash').focus();
  await page.keyboard.press('Enter');
  const inTrash = trashWindow.getByRole('option', { name: 'Egg' });
  await inTrash.focus();
  await page.keyboard.press('Shift+F10');
  await page
    .getByRole('menu', { name: 'Egg' })
    .getByRole('menuitem', { name: 'Put Away' })
    .click();
  await expect(icon(page, 'Egg')).toBeVisible();

  // In again, and still there after a reload.
  await icon(page, 'Egg').focus();
  await page.keyboard.press('Delete');
  await page.reload();
  await expect(icon(page, 'Egg')).toHaveCount(0);
  await icon(page, 'Trash').focus();
  await page.keyboard.press('Enter');
  await expect(trashWindow.getByRole('option', { name: 'Egg' })).toBeVisible();

  // Empty Trash throws the egg away for good (no scolding: it isn't Mike's).
  await trashWindow.getByRole('button', { name: 'Empty' }).click();
  await expect(
    page.getByText('The Trash is empty. A new egg will turn up soon.'),
  ).toBeAttached();
  await expect(page.getByRole('dialog', { name: /whaddaya/ })).toHaveCount(0);
  await expect(trashWindow.getByText('The Trash is empty.')).toBeVisible();
  await expect(icon(page, 'Egg')).toHaveCount(0);
  // A new egg turns up a couple of minutes later.
  await page.clock.runFor(2 * 60 * 1000 + 500);
  await expect(icon(page, 'Egg')).toBeVisible();
});

test('its menu works from the keyboard alone', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'desktop keyboard');
  await seedPet(page, 0);
  await page.goto('./');
  const pet = petOnDesktop(page, 'Pebble');
  const menu = page.getByRole('menu', { name: 'Pebble' });
  const item = (name: string) => menu.getByRole('menuitem', { name });

  // Focus goes into the menu and stays there while the pet re-renders behind it.
  await pet.focus();
  await page.keyboard.press('Enter');
  await expect(item('Feed')).toBeFocused();
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
  await expect(item('Feed')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(item('Pet')).toBeFocused();

  // Esc closes it and gives focus back; Tab then moves on.
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(pet).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(pet).not.toBeFocused();

  // And an item can be chosen.
  await pet.focus();
  await page.keyboard.press('Enter');
  await expect(item('Feed')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Pebble munches the snack. Yum!')).toBeAttached();
});

test('its menu scrolls when the screen is too short for it', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'sets its own size');
  await seedPet(page, 0);
  await page.setViewportSize({ width: 320, height: 200 }); // 1280×800 at 400% zoom
  await page.goto('./');
  await petOnDesktop(page, 'Pebble').focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'Pebble' });
  // Once it has moved into place.
  await expect
    .poll(async () => {
      const box = await menu.boundingBox();
      return !!box && box.y >= 0 && box.y + box.height <= 200;
    })
    .toBe(true);
  await page.keyboard.press('ArrowUp'); // round to the last item
  const last = menu.getByRole('menuitem', { name: 'Say goodbye…' });
  await expect(last).toBeFocused();
  await expect(last).toBeInViewport({ ratio: 0.9 });
});

test('two open tabs share one pet', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the same on every device');
  await seedPet(page, 0, 40);
  await page.goto('./');
  const other = await context.newPage();
  await other.emulateMedia({ reducedMotion: 'reduce' });
  await other.goto('./');
  await expect(petOnDesktop(other, 'Pebble')).toBeVisible();

  // Fed in one, then petted in the other: both count, in both tabs.
  await choose(page, 'Pebble', 'Feed');
  await expect(await meters(other, 'Pebble')).toContainText('Hunger 70 of 100');
  await choose(other, 'Pebble', 'Pet');
  for (const tab of [page, other]) {
    await expect(await meters(tab, 'Pebble')).toContainText(
      'Hunger 70 of 100, well fed. Happiness 55 of 100',
    );
  }

  // A goodbye in one is a goodbye in both, and no egg yet in either.
  await choose(page, 'Pebble', 'Say goodbye…');
  await page.getByRole('button', { name: 'Goodbye' }).click();
  await expect(petOnDesktop(other, 'Pebble')).toHaveCount(0);
  await expect(icon(other, 'Egg')).toHaveCount(0);
});

test('a poop cleaned in another tab leaves focus on the right one', async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the same on every device');
  await seedPet(page, 0, 80, { poops: 3, hygiene: 40, digest: 3 });
  await page.goto('./');
  const other = await context.newPage();
  await other.goto('./');
  const poops = page.getByRole('button', { name: 'Poop' });
  const focusedX = () =>
    page.evaluate(() => document.activeElement?.getBoundingClientRect().x);

  await poops.nth(1).focus();
  const before = await focusedX();
  await other.getByRole('button', { name: 'Poop' }).first().focus();
  await other.keyboard.press('Delete');
  await expect(poops).toHaveCount(2);
  await expect(poops.first()).toBeFocused();
  expect(await focusedX()).toBe(before);
});

test('Stay Put keeps the pet where it is, and is remembered', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the same on every device');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await seedPet(page, 0);
  await page.goto('./');
  await choose(page, 'Pebble', 'Stay Put');
  await page.mouse.move(5, 300);
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  const pet = petOnDesktop(page, 'Pebble');
  const before = await pet.boundingBox();
  await page.clock.runFor(60_000);
  expect(await pet.boundingBox()).toEqual(before);

  await page.reload();
  await pet.click();
  await expect(
    page.getByRole('menuitem', { name: 'Roam Around' }),
  ).toBeVisible();
});
