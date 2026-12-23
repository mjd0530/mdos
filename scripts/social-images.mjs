// Draws the picture shared links show (public/og.png) and the iPhone home screen icon
// (public/apple-touch-icon.png) from MDOS's own icons, pattern and font. Run it again
// after changing any of those: node scripts/social-images.mjs
//
// CHROMIUM=/path/to/chromium uses a browser other than Playwright's own.

import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
const { ICONS_COLOR } = await vite.ssrLoadModule('/src/assets/icons/icons.ts');
const { patternImage } = await vite.ssrLoadModule('/src/assets/patterns.ts');
const { parsePixels } = await vite.ssrLoadModule('/src/ui/pixels.ts');
await vite.close();

const font = (file) =>
  `url(data:font/ttf;base64,${readFileSync(
    new URL(`../src/assets/fonts/pixel-operator/${file}`, import.meta.url),
  ).toString('base64')})`;

const icon = (name, scale) => {
  const art = parsePixels(ICONS_COLOR[name]);
  const rects = art.runs
    .map(
      (r) =>
        `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="1" fill="${r.color}"/>`,
    )
    .join('');
  return `<svg width="${art.width * scale}" height="${art.height * scale}" viewBox="0 0 ${art.width} ${art.height}" shape-rendering="crispEdges">${rects}</svg>`;
};

const style = `
  @font-face { font-family: Text; src: ${font('PixelOperator.ttf')}; }
  @font-face { font-family: System; src: ${font('PixelOperatorHB.ttf')}; }
  * { box-sizing: border-box; margin: 0; }
  body { color: #000; font: 16px/20px Text; -webkit-font-smoothing: none; }
  svg { display: block; }`;

// Drawn at half size and doubled, so every art pixel is a crisp 2 × 2 block.
const card = `<!doctype html><style>${style}
  body { width: 600px; height: 315px; position: relative; overflow: hidden;
    background: ${patternImage('grey', 'color')} 0 0 / 8px 8px; image-rendering: pixelated; }
  .window { position: absolute; left: 36px; top: 46px; width: 400px;
    background: #fff; border: 1px solid #000; box-shadow: 1px 1px 0 #000; }
  .bar { display: flex; justify-content: center; height: 19px; border-bottom: 1px solid #000;
    background: repeating-linear-gradient(#999 0 1px, #fff 1px 2px) 2px 4px / calc(100% - 4px) 11px no-repeat #ddd; }
  .bar span { padding: 0 8px; background: #ddd; font: 16px/17px System; }
  .body { display: flex; align-items: center; gap: 24px; padding: 28px 24px 30px; }
  h1 { font: 64px/56px System; }
  .icons { position: absolute; right: 24px; top: 34px; display: grid; gap: 22px; }
  .icons div { display: grid; justify-items: center; gap: 2px; width: 88px; }
  .icons span { padding: 0 2px; background: #fff; line-height: 16px; }
</style>
<div class="window">
  <div class="bar"><span>MDOS</span></div>
  <div class="body">${icon('computer', 3)}
    <div><h1>MDOS</h1><p style="font: 32px/32px Text; margin-top: 8px">Mike DeMar's<br>playground</p></div>
  </div>
</div>
<div class="icons">
  ${[
    ['weather', 'Weather'],
    ['player', 'Music'],
    ['trash', 'Trash'],
  ]
    .map(([name, label]) => `<div>${icon(name, 1)}<span>${label}</span></div>`)
    .join('')}
</div>`;

const touchIcon = `<!doctype html><style>${style}
  body { display: grid; place-items: center; width: 180px; height: 180px; background: #ccccff; }
</style>${icon('computer', 4)}`;

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
for (const [html, path, width, height, scale] of [
  [card, 'public/og.png', 600, 315, 2],
  [touchIcon, 'public/apple-touch-icon.png', 180, 180, 1],
]) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
  });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path });
  await page.close();
}
await browser.close();
