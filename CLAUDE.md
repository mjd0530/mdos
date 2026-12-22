# MDOS: working draft

> Decisions: `docs/decisions.md`. Design: `docs/architecture.md`. Build order: `docs/implementation-plan.md`.

An interactive, browser-based desktop OS inspired by early Macintosh System 1–7, serving as Mike DeMar's personal playground (D-039; the portfolio is mikedemar.com). Visitors explore files, folders and apps that show what Mike is making and playing with. It should feel like a working computer, not a website with a retro skin.

New project, separate from the Astro portfolio (`~/Documents/GitHub/website`). Reuse its content and decisions, not its framework.

## How we work
- Mike leads creative direction. Claude is product designer, UX architect and senior frontend engineer: recommend, explain tradeoffs, challenge weak assumptions.
- Discuss before major design or architecture changes; record decisions in `docs/decisions.md`.
- Build in phases: core desktop framework first, verified, then apps one at a time.
- Ask a few questions at a time. Branch per phase/feature; commit or push only when asked.
- Keep docs current in the same change as the code.

## References
- ryOS (`ryokun6/ryos`): **AGPL-3.0. Study patterns only; never copy code.**
- Classic Mac Elements (`danmorgandesigns/classic-mac-elements`): **no license, Apple-derived. Visual reference only; don't ship its files.**
- ryo.lu: a fast, personal front door; the OS is the layer you choose to enter.
- No Apple logo, "Macintosh", "Finder" or Apple system sounds in the product.

## Stack (D-011)
- Vite + React + TypeScript strict. Zustand for state (persisted keys `mikeos:*`, versioned).
- Plain CSS tokens + CSS Modules. No Tailwind, no CSS-in-JS, no animation library.
- Static site, no server. Hosting (D-005): GitHub Pages, deployed by GitHub Actions. Served from `os.mikedemar.com` (`public/CNAME`, D-013). Still never hard-code root `/` URLs; use imports or `import.meta.env.BASE_URL`.
- No new dependency without stating why and the alternative.
- Commands: `npm run dev` · `build` · `preview` · `check` (tsc) · `lint` (oxlint + Prettier) · `test` (Vitest) · `e2e` (Playwright + axe, builds first, port 4330).
- Node 24 LTS (`.nvmrc`); CI uses it. Local npm 10 has a resolver bug with this tree: install with `npx npm@11 install`.
- Music audio (D-034) is in **Git LFS** (`.gitattributes`); install `git-lfs` before committing audio. Encode masters with `scripts/encode-music.sh`; masters (`music-masters/`) never go in git. E2E builds add the fixture album `tests/fixtures/music/` (`MDOS_TEST_MUSIC`) and use the fuller fixture desktop `tests/fixtures/fs.yaml` (`MDOS_TEST_DESKTOP`, D-039); `E2E_PORT` picks another port for a second checkout.

## Architecture
- `src/os/` shell: `OS` (desktop + alerts), `menubar/` (MenuBar, menu types), `menus.ts` (system menus as data), Clock, Announcer (`announce()`), `windows/` (store, geometry, Window, WindowLayer), DesktopIcons + `desktopStore`, IconView (desktop, Files, Trash; drop target and drag-out), `trash.ts` (Trash icon, `moveToTrash`, `putAway`; D-036), `open.ts` (`openNode`: the only way to open a VNode), `persist.ts` (safe `storage` for Zustand `persist`; all keys start `mikeos:`; sanitise on load), `settings.ts` (visitor preferences shown in Control Panel; add a setting only with the feature it controls). Menus are data (`MenuDef`), not JSX.
- `src/vfs/myFiles.ts` + `src/os/myItems.ts`: files and folders the visitor makes (D-044), saved in their browser (`mikeos:files`), merged into the tree by `src/vfs`. Create, rename, move and delete only through `myItems.ts`; Mike's desktop icons can be filed in those folders too (`filed`, D-046; only the filing is saved). `isMine(id)` tells them from Mike's content. Read a folder with `childrenOf()`, not `.children`, and subscribe to `useMyFiles`.
- `src/apps/<id>/` one folder per app: `index.ts` (`defineApp`), `<Name>App.tsx` (default export), `<Name>App.module.css`. Apps render content only; `Window` owns chrome, except free-standing apps (`window.frame: 'none'`, D-035), which draw their own shape with `useWindowFrame()`. How-to: `docs/application-framework.md`. Open with `launch(appId, payload)`.
- `src/pet/` the hidden virtual pet (D-040): not an app. Its egg is a desktop icon; once hatched, `DesktopPet` (lazy-loaded) roams the desktop above icons and below windows, with its poops, snacks and balls; its name, age and meters show on hover, on keyboard focus and in its menu. Dropping a desktop icon on it feeds it the icon (into the Trash).
- `src/ui/` shared controls (Button, Checkbox, Slider, ListView, IconGrid, ScrollArea, Alert…). Apps use these, never one-off copies.
- `src/stores/` windows, desktop, settings (+ app stores only when needed).
- Adding an app = adding a folder. Adding content = editing `content/`, never app code.

## Virtual filesystem and content
- `content/` holds all content (Markdown + `fs.yaml` + images); guide: `docs/content.md`. `build/content-plugin.ts` validates it and emits `virtual:vfs` + lazy `virtual:doc/<id>` modules; read them via `src/vfs` (`desktop`, `findNode`, `pathTo`, `loadDoc`).
- Node kinds: folder (→ Files), doc (→ Notes), app, link. Body headings start at `##`. `fs.yaml` `menu:` lists docs and links in the MDOS menu instead of on the desktop (the Read Me; D-039).
- Music: `content/music/` (`music.yaml` + one `album.yaml` per album) → `virtual:music`, read only by the player (`src/apps/player/`).
- Mike's content is read-only for visitors (their own files are separate, D-044). Required `alt` on every image. Don't invent facts, metrics or quotes; leave `TODO(mike):`.

## Public content only
- All portfolio content is public; there is no NDA work (D-006). Still, this repo is public: if anything looks internal or unreleased, flag it and ask before committing.

## Visual direction
- Two looks (D-032): **Colors** (default, System 7 on the Color Classic) and **Black & White** (the original 1-bit look). Everything takes colour from tokens in `tokens.css`; colour values live under `[data-display='color']`. New art needs both a 1-bit drawing and a colour one (palette in `src/ui/pixels.ts`). Text on highlights stays black and must pass 4.5:1.
- Pixel-exact. Bitmap fonts, crisp edges (`image-rendering: pixelated`), no smooth gradients, blurs or soft shadows. One exception: the music player has soft shadows on the colour display (solid colours, still no gradients; D-037).
- Lives at `os.mikedemar.com` beside the Astro site (D-002).
- Original Mike-specific 1-bit icons and 8×8 desktop patterns, drawn as text rows (`src/assets/icons/icons.ts`, `src/assets/patterns.ts`; key in `src/ui/pixels.ts`) and rendered by `PixelIcon` / `patternDataUri`. Selected icons invert. Fonts (D-014): Pixel Operator HB for system chrome, Pixel Operator for text, CC0; 16px or whole multiples only.
- Design specimen at `/specimen.html` (dev only): add each new building block there for review.
- Never place text on dither patterns.

## Accessibility (WCAG 2.1 AA)
- Every mouse action has a keyboard path: menubar pattern, roving-tabindex icon grid, keyboard window move/resize, Ctrl/⌘+` to cycle windows.
- Focus moves into opened windows and returns on close. Live region announces window changes.
- Real buttons for window controls; labelled windows; ≥ 44px targets on touch.
- Respect `prefers-reduced-motion`. No autoplay audio. Decorative cursor clock is `aria-hidden` and never intercepts input.
- Plain HTML view (`/plain/`, written by the build from the same content; `build/plain.ts`) for no-JS, search engines and anyone who prefers it.
- The build adds a Content Security Policy (`build/csp-plugin.ts`): a new external host or inline script must be added there, or it will be blocked.

## Responsive
- `useDeviceMode()` (D-024): phone < 768px = launcher grid, single tap, one full-screen window; tablet 768–1023px or coarse pointer = desktop with zoomed windows and long-press menus; desktop otherwise. Same apps and stores everywhere.
- E2E runs on desktop, Pixel 7 and iPad Mini; use `tests/e2e/device.ts` where behaviour differs.

## Verify before calling it done
- Typecheck, lint, unit tests (Vitest), Playwright + axe pass.
- Check in the built-in browser at 375 / 768 / 1280 px, keyboard-only, and with reduced motion.
- Report what was and wasn't verified.

## Skills and agents
- Installed: `code-review` per phase, `simplify` after component work, `security-review` before launch and for hosting changes, `run` to drive the dev server.
- Recommended to install: Anthropic **frontend-design** and **Design** (`accessibility-review`, `design-critique`, `design-system`, `ux-copy`).
- Parallel subagents only after the core framework is stable: per-app builds, accessibility audit, visual QA.

## Docs (to create as decisions land)
`docs/discovery.md` (now) · `project-brief` · `design-direction` · `design-system` · `architecture` · `application-framework` · `virtual-filesystem` · `content-management` · `ai-twin` · `decisions` · `implementation-plan`
