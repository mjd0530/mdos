# Decisions

ADR-style log. Each entry: context, decision, consequences.

---

## D-001 Separate project, not the Astro site
_2026-11-10 · Accepted_

Mike OS is a new codebase in `mjd0530/mdos`. The Astro portfolio (`mjd0530/website`) stays as-is. We reuse its content and past decisions, not its framework.

## D-002 Location: `os.mikedemar.com`
_2026-11-10 · Accepted_

Mike OS lives at `os.mikedemar.com`, next to the Astro site at `mikedemar.com`, and the two link to each other. **How** they link (a desktop-icon teaser on the Astro home page, a "Restart in Mike OS" link, etc.) is a design question for later.
**Consequence:** one CNAME record in Route 53; the apex domain and the Astro site are untouched.

## D-003 Original assets, no Apple marks
_2026-11-10 · Accepted_

- ryOS is AGPL-3.0: study its patterns, never copy its code.
- Classic Mac Elements has no license and is derived from Apple's work: visual reference only, none of its files ship.
- We draw original 1-bit icons, use only openly licensed fonts (license recorded per font), and make or source CC0 sounds.
- No Apple logo, "Macintosh", "Finder", "System 7" or Apple system sounds in the product UI. An "Inspired by" credit in About is fine.

## D-004 Visual era: System 7
_2026-11-10 · Accepted (to be explored in Phase 4)_

Mostly black and white, with System 7's small set of greys for depth: bevelled buttons and scroll bars, grey title-bar stripes and window frames. Colour is used sparingly, if at all (e.g. icons or artwork), never for chrome.
**Consequences:**
- Design tokens include a short grey ramp (about 4 steps) on top of black and white.
- Grey is for chrome and decoration only. Text stays black on white (or white on black) so contrast stays well above AA.
- Inactive windows can drop their bevels and stripes the way System 7 did, but their content stays fully readable.

## D-005 Hosting
_2026-11-10 · Accepted: GitHub Pages_

With no server needs (D-006, D-007), GitHub Pages serves the static build at `os.mikedemar.com` via a GitHub Actions deploy. Cloudflare Pages is the fallback if we later want branch previews or a server function.

## D-006 No NDA content
_2026-11-10 · Accepted_

Nothing in the portfolio is under NDA. No access-control system, private repo or `locked` filesystem node is needed. Every case study is public.

## D-007 No AI twin
_2026-11-10 · Accepted_

Mike AI is removed from scope. No chat app, API keys, server functions or knowledge base. This also removes the only reason for a server, so the site is fully static.

## D-008 No music player
_2026-11-10 · Superseded by D-034_

The music player is removed from scope. No audio files, playlist or licensing questions. System sounds (our own, D-003) stay, off or quiet by default.

## D-009 Case studies open as Notes documents
_2026-11-10 · Accepted_

Each portfolio project is a document file in the Portfolio folder. Double-clicking it opens a **Notes** window: a System 7 text-document window showing the full case study (headings, text, metadata, inline images). Clicking an image opens it larger in the image viewer.
**Consequences:**
- One document app serves case studies, About, Read Me and Personal notes. No separate "Portfolio app".
- Case studies are ported from the Astro site's MDX to plain Markdown with front matter (title, client, years, role, scope, impact, images with required `alt`). Full text, not summaries.
- Long documents scroll inside the window; a heading list in the window's menu lets keyboard and screen-reader users jump between sections.
- **Reading width:** text keeps a readable measure (580px), while pictures can grow wider with the window (up to 880px).

## D-010 Sketchbook: local folder + manifest
_2026-11-10 · Accepted_

10–20 drawings to start. That's small enough for images in `content/sketchbook/` plus a `manifest.yaml` (file, title, date, alt, optional description). Adding a drawing = add the image + a few manifest lines + push; GitHub Actions redeploys. No CMS.
A build script resizes each drawing into a thumbnail and a full-size version, so Mike can drop in original exports.

## D-011 Stack
_2026-11-10 · Accepted_

Vite + React + TypeScript strict; Zustand (+ persist) for state; plain CSS tokens + CSS Modules; our own window manager on Pointer Events; Zod for content validation; Vitest + Playwright + axe for tests. Radix for menus is still to be evaluated in the menu bar step. No other runtime dependencies without a stated reason.

## D-012 Scaffold tooling
_2026-11-10 · Accepted_

Current Vite template versions: Vite 8, React 19, TypeScript 7 (strict + `noUncheckedIndexedAccess`). **oxlint** instead of ESLint (the Vite default; one fast binary, no plugin tree). Prettier for formatting (Markdown docs excluded). Vitest 5, Playwright + `@axe-core/playwright` on desktop and mobile Chrome. Node 24 LTS in CI (`.nvmrc`).

## D-013 Temporary address: `mjd0530.github.io/mdos/`
_2026-11-10 · Accepted_

DNS is deferred. Until then the site is served from GitHub's default address, so the CI build sets `BASE_PATH=/mdos/` and there is no `public/CNAME`.
**To switch to `os.mikedemar.com` (D-002):** add a Route 53 CNAME `os → mjd0530.github.io`; restore `public/CNAME` containing `os.mikedemar.com`; remove `BASE_PATH` from `.github/workflows/ci.yml`; set the custom domain and Enforce HTTPS in Settings → Pages.
**Switched 2026-12-21:** Route 53 CNAME added (Mike); `public/CNAME` restored and `BASE_PATH` removed from CI. Mike sets the custom domain and Enforce HTTPS in Settings → Pages right after this merges, since `mjd0530.github.io/mdos/` stops loading assets until he does.
**Rule (still applies):** asset and link URLs go through Vite (imports, `import.meta.env.BASE_URL`), never hard-coded `/…` paths, so they work under both addresses.

## D-014 Fonts: Pixel Operator HB + Pixel Operator
_2026-11-10 · Accepted_

**Context.** No openly licensed Chicago lookalike exists: "Chicago Kare" copies Apple's design, has no published license and uses Apple's trademarked name (ruled out by D-003). Mike chose existing fonts over drawing our own.
**Compared** (specimen, 2026-11-10): Pixel Operator Bold + Regular; **Pixel Operator HB + Regular**; Pixelify Sans Bold + Pixel Operator; Pixelify Sans throughout.
**Decision.** System face (menus, titles, buttons, dialogs): **Pixel Operator HB**. Document face (reading text, labels): **Pixel Operator** Regular/Bold.
**License.** CC0 1.0 (full text in `src/assets/fonts/pixel-operator/LICENSE.txt`); by Jayvee Enaguas, v2018.10.04, from fontlibrary.org.
**Rules.** Drawn on a 16px grid: use 16px or whole multiples only (tokens `--font-size-body/title` = 16px, `--font-size-display` = 32px). TTF files are small (~17 KB each), so no WOFF2 conversion for now.

## D-015 Menus are hand-built, not Radix
_2026-11-10 · Accepted_

**Why.** System 7 menus need press-drag-release, hover-to-switch while open, inverted highlights and pixel glyphs; Radix Menubar would need overriding in most of those places and adds several packages. The WAI-ARIA menubar pattern is ~250 lines (`src/os/menubar/MenuBar.tsx`).
**Guardrails.** Playwright tests cover mouse, keyboard (one Tab stop, arrows, Home/End, Enter/Space, Esc with focus return), touch taps, and axe with a menu and an alert open (`tests/e2e/menubar.spec.ts`).
**Alerts** use native `<dialog>` + `showModal()` (focus trap, inert page, Esc, focus return for free); focus moves to the default button so Return confirms.

## D-016 No dock; open things from icons
_2026-11-11 · Accepted (Mike)_

There is no dock and no Application menu. Visitors open files, folders and apps by double-clicking their icons on the desktop and in Files windows (steps 7, 9). Switching between open windows: click a window, **Ctrl+`**, or File → Next Window. Revisit only if testing shows visitors get lost.

## D-017 Window manager
_2026-11-11 · Accepted_

- **State:** one Zustand store (`src/os/windows/store.ts`): windows in creation order (DOM order, so restacking never moves focus) plus a separate back-to-front `order`; geometry rules are pure functions with unit tests (`geometry.ts`).
- **Semantics:** each window is `role="dialog" aria-modal="false"` labelled by its title. Opening focuses the window; closing hands focus to the window beneath, else back to whatever opened it. A polite live region announces opens and closes.
- **Keyboard:** the title is focusable; arrows move 16px, Shift+arrows resize. **Ctrl+`** cycles windows (Shift reverses). ⌘` belongs to macOS and ⌘W/Ctrl+W close the browser tab before a page sees them, so neither is used; File → Close Window covers closing.
- **Scroll bars:** custom System 7 bars (arrows, grey track, fixed square thumb) over a natively scrolling, focusable viewport. The bars are pointer-only (`aria-hidden`); keyboard and screen readers scroll natively.
- **Measuring:** the desktop is measured synchronously on mount and then by ResizeObserver, so a window opened in a background tab still fits the screen.

## D-018 App framework
_2026-11-11 · Accepted_

Apps are folders discovered by `import.meta.glob` (`src/apps/*/index.ts`) and declared with `defineApp` (id, name, icon, instance rule, window size, lazy `load`). `launch(appId, payload)` applies the instance rule (`single` / `multiple` / `per-document`). Each app lazy-loads inside its window behind a crash boundary with Close/Relaunch. Installed apps can list themselves in the M menu, as System 7's Apple menu did. Guide: `docs/application-framework.md`. The throwaway **Hello** app proves it and goes when real apps arrive.

## D-019 Content pipeline
_2026-11-11 · Accepted_

`content/` (Markdown + `fs.yaml`) is read by a Vite plugin (`build/content-plugin.ts`, logic in `build/content.ts`). It validates with Zod and emits `virtual:vfs` (the tree, metadata only) plus one lazily loaded `virtual:doc/<id>` module per document, which imports its images so Vite hashes them. Markdown is rendered at build time with `marked`; content is Mike's own, so HTML is trusted, not sanitised. Body headings shift down one level (`##` → h3) to nest under the window's h2. Bad content fails the build with file + reason; in dev it shows the error overlay and keeps the last good version. `yaml`, `marked` and `zod` are build-time devDependencies: nothing extra ships. Sketchbook images (with resizing) come in step 10. Guide: `docs/content.md`.

## D-020 Desktop icons, Files and Notes (first version)
_2026-11-11 · Accepted_

- **Desktop icons** come from `content/fs.yaml`, laid out System 7 style in a column down the right edge. Click selects (icon and label invert), double-click or Enter opens, icons can be dragged, Special → Clean Up Desktop resets them. Right-click / Shift+F10 opens a context menu.
- **One way to open things:** `openNode()` (`src/os/open.ts`): folders → Files, docs → Notes, apps → their app, links → a new tab.
- **IconView** (`src/os/IconView.tsx`) is shared by the desktop and Files: a single-select listbox with a roving tab stop; arrows move to the nearest icon in that direction.
- **Files** navigates inside its window (Back/Forward, clickable path, icon/list views). One window per folder you open from outside.
- **Notes** is a minimal reader for now; step 9 adds the case-study layout and image viewer.
- **Known gap (step 11):** on phones a window covers the desktop icons. The launcher shell replaces windows there.

## D-021 What Mike OS remembers
_2026-11-11 · Accepted_

- **Saved (localStorage, versioned keys `mikeos:desktop`, `mikeos:windows`):** where icons were dragged; the last rect of each keyed window (one per document in Files/Notes, or a single-instance app). Multi-instance windows still cascade.
- **Not saved:** open windows (a visit starts with a clean desktop; an opt-in "reopen windows" can come with Control Panel), selection, anything personal.
- **Defensive:** storage access never throws (private mode, blocked data); saved values are sanitised on load and bad entries dropped; positions are clamped to the current screen.
- **Special → Reset Desktop…** (confirm; Reset is the default) closes every window, puts icons back and deletes every `mikeos:` key.
- Settings (pattern, screensaver, sounds) will use the same `storage` helper in `src/os/persist.ts` (step 12).

## D-022 Notes, Viewer and the ported case study
_2026-11-11 · Accepted_

- **Notes** shows a case-study header (subtitle, summary, Role / Client / Years / Scope, award), a sticky **Contents** menu (native `<details>`, jumps to a section and moves focus to its heading), and the Markdown body.
- **Pictures are buttons** (made at build time, named "View larger: <alt>") that open **Viewer**: one window per picture, fitted or Actual Size, with the Markdown image title as caption. Viewer is reused by the Sketchbook (step 10).
- **Magic Move** is ported from the Astro site with all real copy and the six real images; sections still marked Placeholder there are `TODO(mike)` comments, and the two films wait for video support in Notes.
- **Hello** is now a hidden test fixture: not in any menu; Playwright opens it through a `?e2e` hook to test windows and crash recovery.
- **Known cost:** case-study PNGs ship at full size (up to ~3 MB each, loaded only when that document is opened and scrolled to). Step 10's image pipeline should resize them along with the Sketchbook.

## D-023 Image pipeline, Sketchbook and Viewer sets
_2026-11-11 · Accepted_

- **Every content picture is resized at build time** with `sharp` (devDependency): longest edge 2000px, WebP q82; Sketchbook thumbnails 192px. Output is cached in `node_modules/.cache/mikeos-images` by file content, so unchanged images are never reprocessed. Magic Move's images went from ~7.5 MB to ~0.53 MB with no visible loss in the annotated mockups.
- **Originals stay in git** (they're the source). If the Sketchbook grows large, consider Git LFS. Pushing several MB over HTTPS may need `git -c http.postBuffer=524288000 push`.
- **Sketchbook** is a `gallery:` entry in `fs.yaml`, backed by `content/sketchbook/manifest.yaml` (file, title, alt, optional date and description). Drawings show as thumbnails in Files. It starts empty until Mike adds drawings.
- **Viewer** opens a *set* of pictures (a gallery folder, or every picture in one document) with Previous / Next buttons, ← → while active, and "n of N". One Viewer window per set; opening another picture from the same set switches that window (re-launch passes the new payload).

## D-024 Phones, tablets and desktops
_2026-11-11 · Accepted_

`useDeviceMode()` (`src/os/device.ts`) picks one of three modes from media queries:

| Mode | When | Behaviour |
|---|---|---|
| **phone** | under 768px wide | Desktop icons become a launcher grid; a single tap opens. Windows are full screen and only the front one is shown (`hidden` + `inert` behind it); closing returns to the window behind, then the launcher. No zoom, collapse or resize. |
| **tablet** | 768–1023px, or any coarse pointer | The System 7 desktop, but windows open zoomed (Restore shrinks them). Long-press an icon for its context menu. |
| **desktop** | otherwise | As before. |

**Touch targets** keep the 11px System 7 boxes but extend their hit areas (29 × 45px, never overlapping: neighbouring boxes get a 16px gap); the menu bar grows to 32px and menu items to 44px on coarse pointers. The menu bar fits a 360px phone without sideways scroll.
**Tests** run on desktop Chrome, Pixel 7 and iPad Mini (in Chromium). `tests/e2e/device.ts` helps tests branch where behaviour differs; `phone.spec.ts` and `tablet.spec.ts` cover each mode. Local runs use half the CPU cores so a busy machine doesn't cause timeouts.

## D-025 Control Panel and settings
_2026-11-11 · Accepted_

- **Settings store** (`src/os/settings.ts`, key `mikeos:settings`): desktop pattern and 12/24-hour clock. Saved values are sanitised (unknown pattern names or wrong types fall back to defaults).
- **Control Panel** (single-instance app, listed in the M menu like System 7's Control Panels): pattern swatches as a native radio group (arrow keys work), a 24-hour checkbox, Restore Defaults. Changes apply immediately.
- **Special → Reset Desktop** now also restores settings, so it truly means "start fresh".
- **Only working settings appear.** Screensaver, sounds and the cursor clock get their Control Panel sections when they're built (step 14).

## D-026 Weather
_2026-11-11 · Accepted_

- **Data:** Open-Meteo forecast + geocoding APIs, called from the browser (free, no key, CORS-enabled; non-commercial use with no ads qualifies). Licence CC BY 4.0: the window always shows "Weather data by Open-Meteo.com" linking to open-meteo.com plus a CC BY 4.0 link.
- **Default place:** Cary, NC. Visitors can search for a city (remembered in settings) or press **Use my location** (asked only on click; coordinates rounded to two decimals, about 1 km, before they leave the browser; never saved).
- **Display:** current temperature, condition (WMO code → words + six new 1-bit icons), feels-like, wind, 5-day highs/lows; °F/°C toggle, remembered.
- **Robustness:** 8 s timeout, malformed responses rejected rather than shown, friendly error with Try Again. Tests mock Open-Meteo entirely.
- Weather is on the desktop (`fs.yaml`) and in the M menu.

## D-027 Screensaver, cursor clock and sounds
_2026-11-11 · Accepted_

- **Screensaver** (Mike's pick: drifting icons): twelve Mike OS icons, white on black at 2×, drift and bounce on a canvas. Starts after 1/2/5/10/30 idle minutes (default 5; not on phones, not in hidden tabs) or from Special → Start Screensaver. Any key, click, touch, scroll or real mouse movement (> 6px) ends it, and that input is swallowed so it never acts on what's underneath. Under reduced motion it's a still scene. It's `aria-hidden`: screen-reader users aren't told about decoration.
- **Cursor clock:** a small time label trailing the mouse pointer. Mouse only (never touch), `pointer-events: none`, `aria-hidden`, hidden while typing, kept inside the screen edges. On by default; switch in Control Panel.
- **Sounds:** synthesized square-wave blips (window open/close, alerts), no audio files, nothing from Apple (D-003). **Off by default**; enabling plays a confirmation chime. Volume slider in Control Panel.
- Control Panel gains Screensaver, Pointer and Sound sections; all are saved and reset with the rest.

## D-028 Plain view, security policy and launch QA
_2026-11-12 · Accepted_

- **Plain view:** the build writes `/plain/` (an index of everything) and `/plain/<doc>/` for every document: static HTML with a few lines of CSS, no JavaScript, real `<figure>`s, headings starting at h1. Linked from the app's `<noscript>` message and Help → Plain Version. Apps (Weather, Control Panel) aren't listed; Sketchbook drawings are. Built only by `npm run build` (not served by the dev server).
- **Content Security Policy** (meta tag, build only): own files only, images also from `data:` (pixel art), network only to Open-Meteo, no objects, no foreign form targets. A test fails if the app trips it.
- **Links** in `fs.yaml` must be `https:`, `http:` or `mailto:`.
- **Images** carry width and height, so pages don't jump while loading.
- **robots.txt** allows everything (it only takes effect once the site is at a domain root, i.e. `os.mikedemar.com`).
- **Launch QA results (local production build, 2026-11-12):** Lighthouse 99–100 performance, 100 accessibility, 100 best practices, 100 SEO on the app and a plain case study. axe: zero violations across every tested state on desktop, phone and tablet. `npm audit` (runtime dependencies): 0 vulnerabilities. Review: the only raw-HTML path is build-rendered Markdown from this repo; external links use `noopener noreferrer`; no secrets or keys exist anywhere.
- **Not verified by tools:** real screen-reader runs (VoiceOver, NVDA), real phones and tablets, Safari and Firefox (tests run in Chromium only), and how the sounds actually sound.

## D-029 Sounds on by default
_2026-11-12 · Accepted (Mike); supersedes "off by default" in D-008 and D-027_

System sounds are on for new visitors. They are short blips (under a quarter of a second) and only ever follow a visitor's own action (opening or closing a window, an alert), so nothing plays on page load; browsers also block audio until the first click or key press. Control Panel → Sound turns them off or adjusts volume, and that choice is remembered. Visitors who already have saved settings keep whatever they had.

## D-031 About Mike on the desktop, open on first visit
_2026-11-12 · Accepted (Mike)_

- **About Mike** (`content/about/biography.md`) sits on the desktop, right after Read Me. The "About Mike" folder is gone; it held only the biography.
- **Portrait** (from the Astro site) heads the About Mike note. Square and tall document pictures count as portraits: at build time they lose the Viewer button and show as a plain picture at most 160px wide in Notes (Mike, 2026-11-14: smaller, and not opened larger). Wide pictures keep click-to-enlarge. A separate Mike.jpg desktop icon was tried and dropped (Mike): one place for it is enough.
- `fs.yaml` gains an `image:` entry for a single picture (PNG or JPG, `name` and `alt` required), resized like Sketchbook drawings and opened in Viewer. Unused for now; desktop icons show such pictures as 32px thumbnails.
- **First visit:** desktop items marked `opensOnFirstVisit: true` (About Mike) open by themselves the first time a browser loads MDOS, so a visitor meets Mike before exploring. Return visits start on a clean desktop. Remembered with `mikeos:visited`; Reset Desktop forgets it. Phones skip it: their launcher is the front door and a full-screen window would hide it. Blocked storage counts as a return visit, so nothing reopens on every load.
- E2E tests start as returning visitors (Playwright `storageState`); `first-visit.spec.ts` covers the first visit.

## D-030 The name is MDOS
_2026-11-12 · Accepted (Mike)_

The product is **MDOS** (one word), not "Mike OS": tab titles, the menu ("About MDOS…"), alerts, plain pages, content and tests. Earlier entries in this log keep the old name where they were written. **Storage keys stay `mikeos:*`** on purpose: renaming them would silently wipe every returning visitor's settings and icon positions. The `?e2e` hook, plugin names and the image cache folder keep the old spelling too; none are visible.

## D-032 Colour display: System 7 on the Color Classic
_2026-11-12 · Accepted (Mike); supersedes D-004's "colour sparingly, never for chrome"_

- **Two looks, colour by default.** Control Panel → **Monitors** switches between **Colors** and **Black & White** (the original 1-bit look, unchanged). `data-display` on `<html>` drives `tokens.css`; set before first paint from saved settings.
- **Palette** (`src/ui/pixels.ts`): one character per colour, shared by icons, chrome art and patterns: platinum greys, lavender, blues, yellow, cream, orange, red, green, tan, pink.
- **Icons:** colour versions of all 16 (`ICONS_COLOR`), same grid and black outlines. Selected icons darken in colour and invert in 1-bit.
- **Chrome:** grey pinstriped title bars and bevelled boxes, grey scroll bars with a highlight-coloured bevelled thumb, a lavender menu-bar mark. Buttons keep System 7's black frames.
- **Highlight Color** (six light choices, default Lavender) for menus, selected icons and rows, pressed tools and text selection. Every choice keeps black text at 4.5:1 or better (unit-tested).
- **Desktop patterns:** each 1-bit pattern has a colour pair; four colour-first patterns (Tweed, Stars, Gingham, Sand) have their own drawings plus 1-bit stand-ins. Default colour desktop: a soft blue-violet.
- **Screensaver** draws colour icons on deep blue in colour mode.
- Still original art only (D-003): no Apple logo or Apple icons.
- Verified: axe clean in both modes with menus, alerts and windows open; Lighthouse unchanged (99–100 / 100 / 100 / 100).


## D-033 A random desktop pattern each visit
_2026-11-12 · Accepted (Mike); the desktop pattern is no longer a saved setting (was D-025)_

- **Every visit starts on a random pattern**, one of the ten, never the one shown last time, so a return visit always looks a little different. Only the last pattern shown is stored (`mikeos:lastPattern`, `src/os/visitPattern.ts`).
- **Control Panel → Desktop Pattern changes it for this visit only.** The choice isn't saved and there is no Random option; the next visit picks again. Restore Defaults and Reset Desktop go back to the pattern the visit started with.
- A `pattern` left in older saved settings is ignored. Blocked storage still gets a random pattern; repeats just become possible.
- **Desktop context menu** (right-click / long-press on empty desktop): **Next Desktop Pattern** steps to the next of the ten, wrapping round, and **Desktop Patterns…** opens Control Panel. Both are for this visit only, like Control Panel.

## D-034 Music player for Mixed Solution
_2026-11-12 · Accepted (Mike); supersedes D-008_

Mike was in Mixed Solution and made its visuals; the band owns the music. MDOS gets a music player for two of its albums.

- **Our own design, two looks.** Mike asked for an iPod, then Winamp, feel, but both names and their distinctive looks are other companies' trademarks and trade dress (D-003). So: **Deck**, a late-90s desktop player (LCD time, scrolling title, spectrum, seek and volume, Playlist / Lyrics / Album tabs), and **Pocket**, an early-2000s handheld (menu screen and a scroll wheel with Back, Previous, Next, Play/Pause and a centre Select). One engine, switchable, remembered. Pocket is pale blue in colour so it doesn't read as a copy of any real device. The app is called "Music" until Mike names it. _Deck was retired and Pocket redrawn in D-037._
- **Content** in `content/music/` (`music.yaml` lists album folders; each has `album.yaml`, cover, `.m4a` files and optional `.txt` lyrics). Validated at build; durations read with `music-metadata` (devDependency, build only; the alternative was typing every length by hand). Emitted as lazy `virtual:music`, so nothing loads until the player opens.
- **Audio files:** AAC 160 kbps (`scripts/encode-music.sh`, ffmpeg), roughly 3–4 MB a song. Masters stay out of git (`music-masters/` is ignored). The encoded copies are stored with **Git LFS**; CI caches the LFS objects so each run doesn't use up the free LFS bandwidth. Each file is emitted once as a hashed asset. No CSP change: audio comes from our own origin. The songs can be downloaded by anyone (public repo, any web player). TODO(mike): confirm that's fine with the band.
- **Playback:** nothing plays until the visitor presses Play (no autoplay). Music keeps playing while the window is collapsed or behind others and **stops when it closes**. A note in the menu bar shows while music plays and brings the player forward. Media Session gives lock-screen and media-key controls. Previous restarts the song after 3 seconds; Shuffle never repeats a song; Repeat cycles Off / All / One.
- **Remembered:** volume, shuffle, repeat and look (`mikeos:player`), never the song or position. Reset Desktop forgets them (`onClearSaved`).
- **Spectrum:** a real Web Audio analyser on desktops; phones and tablets get a decorative stand-in, because routing audio through Web Audio stops background playback on iOS. Hidden from screen readers; still under reduced motion (the title stops scrolling and wraps instead). _Removed with Deck (D-037)._
- **Accessibility:** real buttons and native range inputs with spoken times ("1:23 of 3:45"); Space play/pause, ←/→ previous/next, Shift+←/→ seek 5 s, ↑/↓ volume (Deck) or menu (Pocket), Enter select, Escape back; song changes announced. Inactive LCD flags are hidden, not dimmed (dimmed text failed contrast). axe clean in both looks and both displays.
- **Still to come:** the Deck's Mixed Solution skin from Mike's band artwork, and both looks on `/specimen.html`. _Deck parts superseded by D-037._
- **Windows:** the player is free-standing, with no window frame (D-035).
- **Plain view:** `/plain/music/` lists each album with a native `<audio controls>` per song and lyrics.
- **Not verified:** real iOS lock-screen behaviour and background play, Safari and Firefox, and how real songs sound at 160 kbps.

## D-035 Free-standing music player
_2026-11-13 · Accepted (Mike)_

Mike wanted the player to be a device on the desktop, not a program in a window.

- **`window.frame: 'none'`** in `defineApp` makes a free-standing window: no title bar, frame, scroll bars, zoom or collapse. `Window` keeps everything else (labelled dialog, focus in and back out, stacking, Ctrl+` cycling, remembered position). The app draws its own shape and gets `useWindowFrame()`: a `grip` to spread on whatever people drag it by (drags starting on buttons, inputs, links or `[data-no-drag]` are ignored), a focusable handle where arrow keys move it, and `close`.
- **Both looks are free-standing.** Deck has its own striped title strip (drag it; buttons to switch to Pocket and to close). Pocket is dragged by its body (not the screen or wheel), with a round close button and a slot-shaped grip along its top edge. Each look sets the window to its own size, on open and on every switch (the remembered rect may be the other look's). _Only Pocket remains (D-037)._
- **Phones:** the device is centred on the screen over the desktop pattern (covering the launcher like any phone window), with a 44px close button. Never opened zoomed on tablets. _No close button since D-037: File → Close Window, or drag it to the Trash._
- Replaces D-034's `window.fill`, which is removed.
- **Fixture album:** the placeholder Test Tones moved to `tests/fixtures/music/` and is added only when `MDOS_TEST_MUSIC` is set (the e2e build), so the site ships only real albums. `E2E_PORT` lets a second checkout run e2e tests at the same time.
- **Power Up** (Mixed Solution, 2012) is the first real album, all 10 songs: Beat Grenades, Walk To The Beat, Stankin Linkon, SonRise, The Man I Knew, Colors, Power Up, Commanders, Freedom, Bass Jam (31:48, about 40 MB at 160 kbps). It started with Beat Grenades alone; the rest were added 2026-12-04, with titles, order and year from Mike's masters. Lyrics are TODO(mike). The cover Mike supplied is 240px; a larger one would look sharper in Viewer.
- **Let It Grow** (Mixed Solution, 2009) is the second album, after Power Up in the player (Mike, 2026-12-04), all 8 songs: Case Sealed, The Life, By My Side, Rewind Ur Face, Fly, Next Season, Yin & Yang, Creation (30:54, about 38 MB at 160 kbps). Titles, order, year and the 615×600 cover come from Mike's masters. Lyrics are TODO(mike).

## D-036 Trash: throw things away, never lose them
_2026-11-13 · Accepted (Mike)_

A playful System 7 Trash. Content is read-only, so nothing is ever deleted; the Trash is a place to hide things and bring them back.

- **On the desktop**, in the bottom slot of the first icon column (System 7's corner); the default arrangement keeps that slot free. Phones show it as the last launcher tile. The icon shows a lifted lid and paper (`trashFull`, 1-bit and colour) when anything is inside.
- **In:** drag a desktop icon onto the Trash (it inverts while an icon hovers over it), right-click / long-press → Move to Trash, File → Move to Trash, or Delete / Backspace on a focused icon. A synthesized "clatter" plays on release (`sounds.ts`, D-003), and the move is announced. Only top-level desktop items; items inside folders stay where they are.
- **Out:** open the Trash (a window like Files), then right-click / long-press → Put Away returns the icon to where it was dragged from; or drag an icon out of the Trash window onto the desktop to drop it there (desktops and tablets). A rising blip plays.
- **Empty Trash** (the Trash window's Empty button, the Special menu and the Trash's context menu) empties nothing of Mike's (only the pet's egg is thrown away; D-040; an empty Trash just says so, D-045): it opens a classic error alert with an original stop-sign icon (`stop`) and an original buzzy error sound (`error`; Apple's own alert icons and sounds are off limits): "Error! Hey, whaddaya think you're doing?" with a "Sorry!" button. `Alert` gained a `sound` option for this.
- **Remembered:** Trash contents persist in `mikeos:desktop` (v2) alongside icon positions. Clean Up leaves the Trash alone; Reset Desktop puts everything back.
- Items open normally from inside the Trash. Files showing the Desktop folder hides trashed items too.

## D-037 One look: Pocket, drawn as a real device
_2026-12-04 · Accepted (Mike); retires D-034's Deck look; soft shadows on the player are an exception to D-004's pixel rule_

Mike preferred the handheld to the desktop player, and asked for it to look like a real, photo-realistic device rather than a flat illustration. A pixel-art version was tried first; Mike chose photo-real after seeing a mockup of each.

- **Deck is removed**, with its spectrum and the Web Audio analyser that fed it (so audio no longer routes through Web Audio on any device). The look switch is gone and the window is always the handheld's size; a `skin` left in saved player preferences is ignored. The Deck's Albums tab (closed PR #6) was never merged.
- **Real-looking on the colour display, in solid colours:** no gradients (Mike, after trying them), but soft shadows for depth, the one exception to the pixel rule (D-004). A solid face set into a dark rubber bumper, dark glass around a slightly recessed screen, a solid graphite scroll wheel set into the face with printed labels, a solid silver centre button, a lanyard slot and a dock-connector slot. A soft shadow sits under the device. The screen keeps the pixel fonts, as a real low-res display would.
- **Flat on the 1-bit display:** the same shapes as black line art on white, no shading, like the rest of the system.
- **A new body colour each time it opens:** white, silver, blue, pink, green or gold, never the one shown last time (`mikeos:lastFinish`, `src/apps/player/finish.ts`), like the desktop pattern each visit (D-033). Mike asked for the colours Apple sold this kind of player in; we use the same family of colours in our own shades, without Apple's names or values.
- **Still our own device** (D-003): the dark bumper, graphite wheel and silver centre button, rounder corners and our own labels (BACK) keep it from reading as an iPod. No Apple shapes, names or marks.
- **A bit bigger:** 272×476 (was 240×420).
- **Menu:** Artists → an artist → their albums → songs (Mike: "we need artists as part of the drill in"), then Albums as a shortcut, Now Playing while something plays, Shuffle and Repeat. All the real albums are Mixed Solution's.
- **Turning it off:** no close control on the device (a ×, a power button and a Turn Off menu item were tried; Mike didn't want them). Drag it **onto the Trash**, like dragging a disk to the Trash to eject it: while it's over the Trash it turns see-through and the Trash highlights; dropping plays the Trash sound, closes it (music stops) and puts it back where the drag began, so it reopens there. Works for any free-standing window (`useTrashHover`, `isOverTrash` in `src/os/trash.ts`), which today means only the player. Keyboard, screen-reader and phone users (who can't drag; on phones the Trash is behind the player) use **File → Close Window** in the menu bar.
- Colours are player tokens in `tokens.css` (`--player-bumper`, `--player-face*`, `--player-finish-*`, `--player-bezel`, `--player-screen*`, `--player-wheel*`, `--player-centre*`, `--player-label`, `--player-shine*`, `--player-shadow*`).

## D-038 Placeholder case studies hidden until they're written
_2026-12-09 · Accepted (Mike)_

The Vantage and Hello Design System case studies were only `TODO(mike)` placeholders, so they are taken out of the Portfolio folder in `content/fs.yaml` (Mike: "remove the vantage case study placeholder for now", then yes to Hello Design System too). Visitors no longer see them in MDOS or in the plain view; Portfolio holds Tap to Launch alone. `content/portfolio/vantage.md` and `hello-design-system.md` stay in the repo, unlisted, so bringing one back is one line in `fs.yaml` once Mike has written it. The résumé still names Lenovo Vantage as a product Mike works on; that's a fact, not a link to the case study.

## D-039 MDOS is a playground, not the portfolio
_2026-12-09 · Accepted (Mike)_

The portfolio lives at mikedemar.com. MDOS becomes Mike's playground: a place to try ideas and build small apps, without the job of convincing recruiters. Portfolio, Sketchbook, Resume, Contact and About Mike come off the desktop (Mike: About Mike read like job hunting). Their entries are commented out at the end of `content/fs.yaml` and their files stay in `content/`, so any of them can come back in one edit. Read Me becomes a short playground welcome that points to mikedemar.com for the work. Mike then moved it off the desktop into the MDOS menu, under About MDOS: `content/fs.yaml` gained a top-level `menu:` list (docs and links only) for this. It still opens on the first visit, as About Mike used to, so newcomers get the welcome without a Read Me icon on the desktop; afterwards it's one click away in the menu. The About box, the page description and the plain view say "playground". With no folder left on the desktop, Files is reached only through Trash until a folder comes back.

## D-040 A hidden virtual pet that lives on the desktop
_2026-12-17 · Accepted (Mike)_

Mike asked for a small, original virtual pet in the spirit of 90s handheld pets, hidden on the desktop. A mock was reviewed first (alien, blob and dinosaur; random egg colour). A first build put the pet in its own window; Mike wanted it animated on the desktop itself, roaming freely, with the meters shown only on hover and in its menu. So it isn't an app: it's part of the shell (`src/pet/`), and its code loads only once there's a pet.

- **Discovery:** an **Egg** icon sits beside the Trash from the first visit. Until it hatches, its colour (six shell colours and patterns) and the creature inside (alien, blob or dinosaur) are rolled again on every visit; once it hatches, the pet is kept. Opening the egg (double-click, Enter, or one tap on phones) plays a short hatch where the egg was, and the pet steps out. Names are picked at random per species and can be changed (Rename…). The egg can go in the Trash like any icon (Put Away brings it back, also after a reload). Empty Trash throws it out for good, the one thing it really empties, with no scolding alert unless Mike's things are in there too. A new egg turns up two minutes later, or on the next visit.
- **On the desktop:** the pet (`DesktopPet`; its size grows with it, see D-041) roams anywhere on the desktop, above the icons and below the windows: short strolls and the odd long trek, pauses and a bob, at a pace that suits its mood (bouncy when happy, a shuffle when hungry, bored or unwell). It stays put asleep (Zzz) when tired. It stops while a pointer moves over it or it has keyboard focus, so it's easy to catch. Actions play out on it (munching, a heart, a hopping ball, a nap) with a short caption beside it ("Yum!"). On phones it walks a strip of ground under the launcher grid instead, so it never covers a tap.
- **Meters, out of the way:** nothing floats over the pet. Hovering over it (or focusing it from the keyboard) shows a small white card above its head with its name, stage and age ("Pebble, Kid, 2 days old"; asked for by Bubba, 2026-12-22) over the five meters, each a 7×7 coloured icon (apple, heart, bolt, shower, red cross; D-041), its name and a short bar; a low meter's icon blinks. The card slides sideways to stay on screen near an edge. The same details head its menu, which is how touch screens, with no hover, show them: one tap. For screen readers the pet is a real button named for it, its size and its mood ("Pebble the young dinosaur, hungry"), described by all five values in words.
- **Its menu:** clicking the pet (or Enter, right-click, long-press, Shift+F10) opens a menu: the meters, then Feed, Pet, Play, Sleep (each with the icon of the meter it fills; Play has the ball), Clean Up (when there are poops), Turn Sound Off/On, Rename… (a tiny form over its head) and Say goodbye…. Results are announced. Menu icons come from `ContextMenu`'s optional `icon` and `header`.
- **Meters:** Hunger, Happiness, Energy, Hygiene and Health, 0–100. They drain in real time from saved timestamps, also while the tab is closed (`src/pet/model.ts`, simulated in 10-minute steps): Hunger −4/h, Happiness −3/h, Energy −3/h (it naps and recovers +25/h when Energy runs out). Health falls 1/h for each of Hunger and Happiness under 20 (and 0.25/h while Hygiene is under 20) and heals 2/h while Hunger, Happiness and Energy are 50 or more. A full pet left alone lasts about three days; a visit a day keeps it well.
- **Poops and Hygiene:** the first poop comes about 10 minutes after hatching, then one every 3 hours, or 15 minutes after a meal; at most 4, also while the tab is closed. They lie on the desktop beside where it was (positions saved). Hygiene falls 2/h for each poop and recovers 10/h once they're gone; each poop cleaned up gives +20. Drag a poop onto the Trash (it lights up), press Delete on it, tap it on a phone, or choose Clean Up from the pet's menu.
- **Snacks and balls:** one turns up every minute or two (at most one of each, not saved), left of the icons and never under the pet, which would take the tap meant for it. When it's hungry (Hunger under 85) it walks over and eats a snack; when it wants to play (Happiness under 90, Energy 20 or more) it plays with the ball. Or drag one onto it, or press Enter on it.
- **Eating desktop icons:** drop any desktop icon on the pet (or choose "Feed to …" from the icon's menu) and it eats it, "Crunch!", as a meal; the icon goes to the Trash and Put Away brings it back. If it's napping it says so and the icon goes back; if it's full it eats it anyway and puts on weight (D-041). It never eats anything on its own (an icon vanishing by itself would feel like a bug); now and then it walks up to one and sniffs it. The Trash and the egg can't be eaten.
- **Actions:** Feed (+30 Hunger, +3 Health), Pet (+15 Happiness), Play (+25 Happiness, −15 Energy, −5 Hunger) and Sleep (+40 Energy, +5 Happiness). An action that can't happen (too tired, already rested, napping) says why instead of doing nothing. Feeding a full pet isn't refused: it overeats (D-041).
- **Moods** come from the meters (happy, okay, bored, hungry, sleepy, sick, asleep) and show in the sprite, how it moves and the pet's accessible name.
- **No death.** At zero Health it runs off to explore and leaves a gentle note (an alert); a new egg appears.
- **Saying goodbye:** drag the pet onto the Trash (the Trash lights up), or choose Say goodbye… from its menu; Delete on the focused pet asks too. A confirm, "Say goodbye to …?", has Cancel as the default. Goodbye plays a wave and a float-away, then a new egg turns up two minutes later (or on the next visit).
- **Sounds:** synthesized chiptune phrases (Web Audio, `src/pet/sounds.ts`) for hatch, feed, pet, play, sleep, cleaning up, a low meter, running off and goodbye, a soft pop when a new egg turns up while you're there (the same for every egg), plus an occasional happy chirp, in a different voice per creature. They follow Control Panel's Sound and Volume, only play after the visitor has interacted, and the pet's menu has its own remembered Sound switch. Every sound has a visible and announced equivalent.
- **Kept on Reset Desktop:** the pet is the visitor's, so Reset Desktop leaves `mikeos:pet` alone (`keepOnReset` in `src/os/persist.ts`; Mike).
- **Art:** original 16×16 creatures and 32×32 eggs as text rows (`src/assets/pet/art.ts`), each in 1-bit and colour. The dinosaur stands side-on with a snout and a tail, and turns to face where it walks. Colour tokens: `--pet-hunger`, `--pet-happiness`, `--pet-energy`, `--pet-hygiene`, `--pet-health`; props (snack, ball, poop, meter icons) in `src/pet/props.ts`; mint (`M`) joins the palette.
- **Reduced motion:** the pet doesn't roam or bob, and hatching and goodbyes skip to the end.

## D-041 The pet grows up, and gets round if it's overfed
_2026-12-20 · Proposed (Bubba asked whether the pet grows)_

The pet used to stay the same 48px sprite for life, with only an age in days. Now it grows, and how it's fed shows.

- **Three sizes:** it hatches a **baby** (32px: the size it was inside its egg), is a **kid** (48px) after 24 hours well fed and **grown up** (64px) after 72 (now 144, D-042). It's the same drawing at 2, 3 and 4 screen pixels per art pixel, so it stays crisp.
- **Only if it's fed:** growth counts hours with Hunger at 50 or more (`growth` in `src/pet/model.ts`), so a pet left hungry stays small until it's fed again. A visit or two a day grows it up in about six days. It never shrinks back.
- **Overfeeding:** Feed (or a snack, or an eaten desktop icon) when Hunger is already 90 or more is no longer refused: it eats it, says "Stuffed!", loses 2 Health and gains 20 `weight`. At 40 or more it's visibly round (`fatten` in `src/assets/pet/art.ts`: two art pixels wider round the middle and one lower at the tummy, outline kept shut). Weight wears off at 2 an hour and 5 a game, so a binge shows for most of a day.
- **Saying so:** its menu opens with its name, stage and age ("Chomp, Kid, 2 days old", plus "a bit round"), and its accessible name and description say it too.
- **Older saved pets** count as grown as their age (hours since hatching) and start at no extra weight.
- **Meter icons** are 7×7 now, with an outline each: apple (Hunger), heart (Happiness), bolt (Energy), shower (Hygiene, was a drop) and a red cross (Health, was a green plus); the Health bar is red to match.

## D-042 Growing up takes six days
_2026-12-22 · Accepted (Bubba)_

Bubba remembered a Tamagotchi taking a long time to grow up. The 1996 original reached adult at age 6, roughly a day per year, so three days felt quick.

- **Timing:** still a kid after 24 hours well fed, so there's a change to see early on, but grown up after 144 (was 72). Hungry hours still don't count.
- **Already grown up:** a saved pet that had reached 72 hours stays grown up (`keepGrown` in `src/pet/model.ts`; `mikeos:pet` is now version 2). Younger pets carry on from the hours they have.
- **Tradeoff:** fewer casual visitors will see a grown-up pet.

## D-043 Pet and focus fixes from the December audit
_2026-12-22 · Accepted (Bubba)_

- **Focus ring on patterns:** the blue ring (`--color-focus`) is the same blue as the Stars pattern and faint on most others. Anything focusable that sits on the desktop pattern or the player's body and wheel adds `box-shadow: var(--shadow-focus)`: white, blue, white. Use it for anything new that can take focus there. Focus inside windows keeps the plain ring (5.4:1 on white).
- **Two tabs, one pet:** each open tab used to save its own copy of the pet over the other's. Now a tab takes up what another one saves (`syncPet` in `src/pet/store.ts`, on the browser's `storage` event and on return to the tab).
- **Pop-up menus** take focus once, when they open, and scroll when they're taller than the screen. On short, narrow screens (400% zoom) the pet's meters stay beside its actions, so the actions start at the top.

## D-044 Visitors can make their own files and folders
_2026-12-22 · Accepted (Bubba asked for it and agreed the plan)_

Right-click the desktop and make a folder or a plain text file, name it, write in it, drag it around. It makes MDOS feel like a computer you use, not just look at.

- **Only in this browser:** items live in `localStorage` (`mikeos:files`), never on a server; the editor says "Saved in this browser only", and says so if saving fails. No rich text, uploads or sharing. Up to 50 items and 20,000 characters a file, well inside the browser's limit; at 50, "The disk is full".
- **Making:** right-click (or press and hold) an empty spot, File → New Folder / New Text File, or New in a folder's window. The name is ready to type over straight away.
- **Naming:** F2, Rename in the icon's menu, or File → Rename. Return or clicking away keeps the name, Esc doesn't. A name already used beside it gets a number.
- **Moving:** drag onto a folder's icon or open window, out of a window onto the desktop, or onto the Trash. **Move To…** does the same from the keyboard and on phones. Folders nest.
- **Mike's things stay his:** they can't be renamed; his folders don't take visitors' files. (His desktop icons can go in visitors' folders since D-046.)
- **Trash:** Put Away returns an item to the folder it came from (or the desktop if that's gone). Empty Trash really deletes the visitor's own items, so it asks first with Cancel as the default; Mike's things stay, and the scolding alert (D-036) still appears when only his are in there.
- **Reset Desktop keeps them**, like the pet: they're the visitor's work.
- **Text Editor** (`src/apps/editor`) is separate from Notes, which only reads Mike's documents.
- **Two tabs** stay in step through the browser's `storage` event, so one can't save over the other with an old copy.

## D-045 The rest of the December audit
_2026-12-22 · Accepted (Bubba: "all!")_

- **The pet can stay put:** Stay Put / Roam Around in its menu, remembered in `mikeos:pet`. Staying put also stops its bob, so nothing on the desktop has to keep moving (WCAG 2.2.2). Only the first snack or ball of a visit is announced. Its meter bars are twice as wide, and the Happiness bar matches its heart.
- **Collapsed windows keep their contents** (scroll position, half-typed text): hidden, not removed. Phones ignore the collapsed state, since they have no box to undo it.
- **Menus show only what can work:** Edit and View are gone until something in them does. File → Open opens the selected icon.
- **The player opens right of centre** the first time (`window.place: 'right'`), clear of the windows cascading from the left. Play retries a song that failed to load.
- **Reset Desktop defaults to Cancel**, like every other dialog that throws something away.
- **Pattern names** match the colours you see: Lilac, Mint and Pink Stripe in Colors (`colorName`); Grey, Light and Diagonal in Black & White.
- **Targets:** the menu bar and the player's rows are 44px on touch screens. With a mouse the title bar boxes still look 11px but take a 25px click, with 12px between them.
- **The cursor clock hides while a menu is open.** Pressed, selected and highlighted controls use the system's own selection colours in Windows high contrast (`base.css`).
- **Shared links** show a picture and iPhones get a home screen icon, both drawn from MDOS's own art by `scripts/social-images.mjs`.
- **Published pages** no longer carry Markdown comments (`TODO(mike)` notes), and only mention lyrics once a song has some.
- **Saving:** a window drag saves once, on release, and nothing is written to `localStorage` when it hasn't changed.

## D-046 Mike's desktop icons can go in visitors' folders
_2026-12-22 · Accepted (Bubba)_

Dropping Music or Weather on a visitor's folder left it sitting on top, which looked broken. Any of Mike's desktop icons can now go in a visitor's folder: by dragging, or with Move To… once there's a folder.

- **Only the filing is saved** (`filed` in `mikeos:files`): the content itself isn't copied, renamed or changed. Icons inside Mike's own folders, the Trash and the pet's egg don't move.
- **Nothing of Mike's is ever lost:** deleting a folder puts his icons back on the desktop, the Empty Trash alert says so, and Reset Desktop brings them all home.
