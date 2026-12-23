import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { isPhone, unzoom } from './device.ts';

// Files and folders the visitor makes (D-044).

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const desktopIcons = (page: Page) =>
  page.getByRole('listbox', { name: 'Desktop' });
const icon = (page: Page, name: string) =>
  desktopIcons(page).getByRole('option', { name, exact: true });
const nameField = (page: Page) =>
  page.getByRole('textbox', { name: /^New name for/ });

const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations;

/** Make something from the desktop's own menu, and name it. */
async function make(page: Page, what: 'Folder' | 'Text File', name: string) {
  const desk = await page.getByRole('main').boundingBox();
  // An empty spot on every screen: low on the left.
  await desktopIcons(page).dispatchEvent('contextmenu', {
    clientX: 60,
    clientY: (desk?.y ?? 0) + (desk?.height ?? 0) - 200,
  });
  await page
    .getByRole('menu', { name: 'Desktop' })
    .getByRole('menuitem', { name: `New ${what}` })
    .click();
  await expect(nameField(page)).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  await expect(icon(page, name)).toBeFocused();
}

async function menuFor(page: Page, target: Locator, name: string) {
  await target.focus();
  await page.keyboard.press('Shift+F10');
  return page.getByRole('menu', { name, exact: true });
}

async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) {
    await page.mouse.move(
      from.x + ((to.x - from.x) * i) / 5,
      from.y + ((to.y - from.y) * i) / 5,
    );
  }
}

const centre = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('not on screen');
  return { x: box.x + box.width / 2, y: box.y + 16 };
};

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  // The desktop is drawn by the app, so a right-click before this does nothing.
  await expect(icon(page, 'Trash')).toBeVisible();
});

test('make a text file, write in it, and find it after a reload', async ({
  page,
}) => {
  await make(page, 'Text File', 'Shopping');
  await page.keyboard.press('Enter');
  const editor = page.getByRole('dialog', { name: 'Shopping' });
  const text = editor.getByRole('textbox', { name: 'Text of Shopping' });
  await text.fill('Milk\nEggs');
  await expect(editor.getByText('Saved in this browser only')).toBeVisible();
  expect(await axe(page)).toEqual([]);

  await page.reload();
  await icon(page, 'Shopping').focus();
  await page.keyboard.press('Enter');
  await expect(text).toHaveValue('Milk\nEggs');
});

test('the window scrolls a long file and keeps the caret in view', async ({
  page,
}) => {
  await make(page, 'Text File', 'Long');
  await page.keyboard.press('Enter');
  const text = page.getByRole('textbox', { name: 'Text of Long' });
  await text.fill('line\n'.repeat(80));
  await text.press('ControlOrMeta+End');
  await page.keyboard.type('the end');
  const viewport = text.locator(
    'xpath=ancestor::*[contains(@class,"viewport")]',
  );
  await expect
    .poll(() => viewport.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(500);
});

test('rename with F2; Esc keeps the old name; a taken name gets a number', async ({
  page,
}) => {
  await make(page, 'Folder', 'Ideas');
  await make(page, 'Folder', 'Plans');
  await page.keyboard.press('F2');
  await expect(nameField(page)).toHaveValue('Plans');
  expect(await axe(page)).toEqual([]);
  await page.keyboard.type('Nope');
  await page.keyboard.press('Escape');
  await expect(icon(page, 'Plans')).toBeFocused();

  await page.keyboard.press('F2');
  await page.keyboard.type('Ideas');
  await page.keyboard.press('Enter');
  await expect(icon(page, 'Ideas 2')).toBeFocused();
});

test('Mike’s icons can’t be renamed', async ({ page }) => {
  await icon(page, 'Weather').focus();
  await page.keyboard.press('F2');
  await expect(nameField(page)).toHaveCount(0);
  const menu = await menuFor(page, icon(page, 'Weather'), 'Weather');
  await expect(menu.getByRole('menuitem', { name: 'Open' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Rename' })).toHaveCount(0);
});

test('Move To… puts a file in a folder, and New works inside it', async ({
  page,
}) => {
  await make(page, 'Folder', 'Ideas');
  await make(page, 'Text File', 'One');
  const menu = await menuFor(page, icon(page, 'One'), 'One');
  await menu.getByRole('menuitem', { name: 'Move To…' }).click();
  const dialog = page.getByRole('dialog', { name: /^Move “One” to/ });
  await dialog.getByRole('radio', { name: 'Ideas' }).check();
  expect(await axe(page)).toEqual([]);
  await dialog.getByRole('button', { name: 'Move' }).click();
  await expect(icon(page, 'One')).toHaveCount(0);

  await icon(page, 'Ideas').focus();
  await page.keyboard.press('Enter');
  const files = page.getByRole('dialog', { name: 'Ideas' });
  await expect(files.getByRole('option', { name: 'One' })).toBeVisible();
  await files.getByRole('button', { name: 'New' }).click();
  await page.getByRole('menuitem', { name: 'New Folder' }).click();
  await page.keyboard.type('Inner');
  await page.keyboard.press('Enter');
  await expect(files.getByRole('option', { name: 'Inner' })).toBeFocused();
  expect(await axe(page)).toEqual([]);
});

test('Mike’s icons go into a folder and survive it being emptied', async ({
  page,
}) => {
  await make(page, 'Folder', 'Mine');
  const menu = await menuFor(page, icon(page, 'Weather'), 'Weather');
  await menu.getByRole('menuitem', { name: 'Move To…' }).click();
  await page.getByRole('radio', { name: 'Mine' }).check();
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(icon(page, 'Weather')).toHaveCount(0);

  await page.reload();
  await expect(icon(page, 'Weather')).toHaveCount(0);
  await icon(page, 'Mine').focus();
  await page.keyboard.press('Enter');
  const files = page.getByRole('dialog', { name: 'Mine' });
  await expect(files.getByRole('option', { name: 'Weather' })).toBeVisible();
  expect(await axe(page)).toEqual([]);

  await icon(page, 'Mine').focus();
  await page.keyboard.press('Delete');
  await icon(page, 'Trash').focus();
  await page.keyboard.press('Enter');
  await page
    .getByRole('dialog', { name: 'Trash', exact: true })
    .getByRole('button', { name: 'Empty' })
    .click();
  const ask = page.getByRole('dialog', { name: 'Empty the Trash?' });
  await expect(ask.getByText('goes back to the desktop')).toBeVisible();
  await ask.getByRole('button', { name: 'Empty' }).click();
  await expect(icon(page, 'Weather')).toBeAttached();
});

test('the Trash asks before deleting, and Put Away saves a file', async ({
  page,
}) => {
  await make(page, 'Text File', 'Keep');
  await page.keyboard.press('Delete');
  await make(page, 'Text File', 'Toss');
  await page.keyboard.press('Delete');
  await icon(page, 'Trash').focus();
  await page.keyboard.press('Enter');
  const trash = page.getByRole('dialog', { name: 'Trash', exact: true });
  const menu = await menuFor(
    page,
    trash.getByRole('option', { name: 'Keep' }),
    'Keep',
  );
  await menu.getByRole('menuitem', { name: 'Put Away' }).click();

  await trash.getByRole('button', { name: 'Empty' }).click();
  const ask = page.getByRole('dialog', { name: 'Empty the Trash?' });
  // Return is the safe choice.
  await expect(ask.getByRole('button', { name: 'Cancel' })).toBeFocused();
  expect(await axe(page)).toEqual([]);
  await page.keyboard.press('Enter');
  await expect(trash.getByRole('option', { name: 'Toss' })).toBeVisible();
  await trash.getByRole('button', { name: 'Empty' }).click();
  await ask.getByRole('button', { name: 'Empty' }).click();
  await expect(trash.getByText('The Trash is empty.')).toBeVisible();
  await expect(icon(page, 'Keep')).toBeAttached();
});

test('Reset Desktop keeps what the visitor made', async ({ page }) => {
  await make(page, 'Text File', 'Mine');
  await page
    .getByRole('menubar')
    .getByRole('menuitem', { name: 'Special', exact: true })
    .click();
  await page.getByRole('menuitem', { name: 'Reset Desktop…' }).click();
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.reload();
  await expect(icon(page, 'Mine')).toBeAttached();
});

test('File → New Folder works from the menu bar', async ({ page }) => {
  await page
    .getByRole('menubar')
    .getByRole('menuitem', { name: 'File', exact: true })
    .click();
  await page.getByRole('menuitem', { name: 'New Folder' }).click();
  await expect(nameField(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(icon(page, 'untitled folder')).toBeFocused();
});

test('two tabs: a change in one shows in the other', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await other.goto('./');
  await page.bringToFront();
  await make(page, 'Text File', 'Shared');
  await expect(icon(other, 'Shared')).toBeAttached();

  // Thrown away here, it goes there too, and a save from that tab doesn't bring it back.
  await page.keyboard.press('Delete');
  await expect(icon(other, 'Shared')).toHaveCount(0);
  await icon(other, 'Weather').focus();
  await other.keyboard.press('Delete');
  await page.reload();
  await expect(icon(page, 'Weather')).toHaveCount(0);
  await expect(icon(page, 'Shared')).toHaveCount(0);
});

test('a window left in a deleted folder has a way back', async ({ page }) => {
  await make(page, 'Folder', 'Inner');
  await make(page, 'Folder', 'Outer');
  const menu = await menuFor(page, icon(page, 'Inner'), 'Inner');
  await menu.getByRole('menuitem', { name: 'Move To…' }).click();
  await page.getByRole('radio', { name: 'Outer' }).check();
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await icon(page, 'Outer').focus();
  await page.keyboard.press('Enter');
  const files = page.getByRole('dialog', { name: 'Outer' });
  await files.getByRole('option', { name: 'Inner' }).focus();
  await page.keyboard.press('Enter');
  const inner = page.getByRole('dialog', { name: 'Inner' });
  await expect(inner.getByText('This folder is empty.')).toBeVisible();

  // Deleted in another tab.
  await page.evaluate(() => {
    const key = 'mikeos:files';
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    saved.state.items = saved.state.items.filter(
      (item: { name: string }) => item.name !== 'Inner',
    );
    localStorage.setItem(key, JSON.stringify(saved));
    window.dispatchEvent(new StorageEvent('storage', { key }));
  });
  await page.getByRole('button', { name: 'Go to Desktop' }).click();
  await expect(
    page
      .getByRole('dialog', { name: 'Desktop' })
      .getByRole('option', { name: 'Outer' }),
  ).toBeVisible();
});

test('touch: holding an empty spot opens the New menu', async ({
  page,
}, testInfo) => {
  test.skip(!isPhone(testInfo) && testInfo.project.name !== 'tablet');
  const desk = await page.getByRole('main').boundingBox();
  if (!desk) throw new Error('no desktop');
  const touch = {
    pointerType: 'touch',
    pointerId: 5,
    button: 0,
    clientX: 60,
    clientY: desk.y + desk.height - 60,
    bubbles: true,
  };
  await desktopIcons(page).dispatchEvent('pointerdown', touch);
  const menu = page.getByRole('menu', { name: 'Desktop' });
  await expect(
    menu.getByRole('menuitem', { name: 'New Folder' }),
  ).toBeVisible();
  // Under the finger, kept on screen.
  const box = await menu.boundingBox();
  expect(box?.x).toBe(60);
  expect(box?.y).toBeGreaterThan(desk.y + desk.height / 2);
});

test.describe('mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse drags on desktop only');

  test('dragging one of Mike’s icons onto a folder puts it inside', async ({
    page,
  }) => {
    await make(page, 'Folder', 'Box');
    await drag(
      page,
      await centre(icon(page, 'Weather')),
      await centre(icon(page, 'Box')),
    );
    await page.mouse.up();
    await expect(icon(page, 'Weather')).toHaveCount(0);
  });

  test('right-click makes a folder there; drag files in, out, and to the Trash', async ({
    page,
  }) => {
    await page.mouse.click(200, 500, { button: 'right' });
    await page.getByRole('menuitem', { name: 'New Folder' }).click();
    await page.keyboard.type('Box');
    await page.keyboard.press('Enter');
    const box = await icon(page, 'Box').boundingBox();
    expect(Math.abs((box?.x ?? 0) + 44 - 200)).toBeLessThan(3);

    await page.mouse.click(400, 500, { button: 'right' });
    await page.getByRole('menuitem', { name: 'New Text File' }).click();
    // Clicking away keeps the typed name.
    await page.keyboard.type('Letter');
    await page.mouse.click(600, 600);
    await expect(icon(page, 'Letter')).toBeVisible();

    // Onto the folder's icon, which lights up on the way.
    await drag(
      page,
      await centre(icon(page, 'Letter')),
      await centre(icon(page, 'Box')),
    );
    await expect(icon(page, 'Box')).toHaveAttribute('data-highlighted', 'true');
    await page.mouse.up();
    await expect(icon(page, 'Letter')).toHaveCount(0);

    // Out of its window onto the desktop.
    await icon(page, 'Box').dblclick();
    const files = page.getByRole('dialog', { name: 'Box' });
    await unzoom(files);
    const win = await files.boundingBox();
    if (!win) throw new Error('no window');
    const spot = { x: win.x + win.width + 80, y: win.y + 60 };
    await drag(page, await centre(files.getByRole('option')), spot);
    await page.mouse.up();
    await expect(files.getByText('This folder is empty.')).toBeVisible();
    const out = await icon(page, 'Letter').boundingBox();
    expect(Math.abs((out?.x ?? 0) + 44 - spot.x)).toBeLessThan(4);

    // Back in through the open window, then to the Trash from there.
    await drag(page, await centre(icon(page, 'Letter')), {
      x: win.x + win.width / 2,
      y: win.y + win.height / 2,
    });
    await page.mouse.up();
    await expect(files.getByRole('option', { name: 'Letter' })).toBeVisible();
    await drag(
      page,
      await centre(files.getByRole('option', { name: 'Letter' })),
      await centre(icon(page, 'Trash')),
    );
    await page.mouse.up();
    await expect(files.getByText('This folder is empty.')).toBeVisible();
    await icon(page, 'Trash').dblclick();
    await expect(
      page
        .getByRole('dialog', { name: 'Trash', exact: true })
        .getByRole('option', { name: 'Letter' }),
    ).toBeVisible();
  });
});
