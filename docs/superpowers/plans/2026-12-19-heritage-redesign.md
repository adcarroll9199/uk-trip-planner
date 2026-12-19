# Heritage Guidebook Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every screen the "heritage guidebook" look (mockup A) with a dark "leather-bound" variant, without changing any stored data or feature.

**Architecture:** Restyle in place. New design tokens, self-hosted fonts and inline-SVG icons; small markup changes in view files for the day heading, a shared timeline component, idea labels and underlined sub-tabs. The data layer (`js/store.js`, `js/firestore-backend.js`, `js/schema.js`, `js/edit.js`) is not modified.

**Tech Stack:** Plain ES modules, no build step; CSS custom properties; Playwright 1.63 e2e (`npm run e2e`), `node --test` unit tests (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-19-heritage-redesign-design.md`

Mockup reference (look only, not code to copy): `/tmp/claude-0/s/803235779592/scratchpad/mock/mock-A.png` and `gen.cjs` (theme A CSS) in the same folder.

## Global Constraints

- Do not modify `js/store.js`, `js/firestore-backend.js`, `js/schema.js`, `js/edit.js`, collection names or field names.
- Light tokens: `--bg:#f6f1e7` (paper), `--card:#fffdf8`, `--fg:#2b2622` (ink), `--accent:#1f4d3a` (racing green), `--label:#7a2632` (burgundy), `--border:#e3d9c6`.
- Dark "leather-bound": deep green-black background, cream text, brighter green/burgundy tints; same fonts.
- Fonts: Fraunces (headings, place names, big numbers) and Source Sans 3 (body), woff2 in `vendor/fonts/` with OFL licence text; precached in `sw.js`.
- Text contrast ≥ 4.5:1 for body/label/link colours on `--bg` and `--card`, light and dark.
- Tap targets ≥ 44px; app must keep working offline.
- No real brand's look (no guidebook publisher, no TfL roundel).
- Check at 360, 390, 820, 1280 px wide, light and dark.
- All user text still via `el()`/textContent; links still `target=_blank rel=noopener`.
- Bump `SHELL` in `sw.js` once per task that changes shipped files (currently `trip-shell-v12`).

## Review Focus

1. Very long names/addresses/notes (e.g. 80-char hotel name, multi-line notes) — wrap inside cards and timeline rows, never overflow horizontally at 360px. Test in Task 4.
2. Entries with no time (all-day places, check-in without time) — timeline row still aligns, shows no stray "undefined"/blank pill. Test in Task 4.
3. Today before/after the trip and with no dates set — new heading still renders sensibly (countdown / "Trip complete" / set-dates prompt). Test in Task 4.
4. Fonts failing to load (offline first visit) — fallback serif/sans keep layout usable (`font-display: swap`, fallback stacks). Checked in Task 2 by the font-face rule assertion.
5. Dark mode on every screen, including dialogs, map popups, banner and toasts — readable. Checked by Task 2 contrast test + Task 6 screenshots.

---

### Task 1: Data-safety baseline test (written against today's code)

**Files:**
- Create: `tests/data-safety.test.mjs` (reuse the server/browser setup pattern from `tests/e2e.test.mjs`; add it to the `e2e` script: `node --test tests/e2e.test.mjs tests/data-safety.test.mjs`)
- Modify: `package.json`

**Interfaces:**
- Produces: `FULL_SEED` (exported const in the test file) — a demo seed with settings (name, start, end, 5 travelers) and ≥1 item in flights, lodging, cars, places, todos where **every field in `FIELDS` from `js/schema.js` is filled** with a distinctive value (e.g. `'CONF-LODGE-77'`, notes with a line break, an 80-char lodging name, a place with no time).

- [ ] **Step 1: Write the tests**

```js
test('every screen still shows what it showed before the redesign', ...)
// For each [tab, strings] in VISIBLE (below), open #demo with FULL_SEED, go to tab
// (and sub-tab for Bookings: Lodging, Flights, Car; Places: My Places), assert each
// string is in #view textContent.
test('every field of every item is reachable in its edit form', ...)
// For each collection item: open its card's edit dialog, assert every non-empty
// FIELDS value appears as an input/select/textarea value (location fields: the
// lat/lng-derived label or coordinates text shown in the widget).
test('visiting every screen does not change stored data', ...)
// After visiting all tabs, JSON of window.__store.data for the 5 collections +
// settings deep-equals FULL_SEED (ignoring editedBy/updatedAt the store may add).
```

`VISIBLE` is built by first running the screens on the **current** code and listing the seeded strings that appear per tab (record them as literals in the file; e.g. Today: hotel name, confirmation, address; Itinerary: flight number, route, car company, place names; Bookings/Lodging: name, address, confirmation, link …).

- [ ] **Step 2: Run on current code**

Run: `npm run e2e`
Expected: all pass (this is the baseline; it must pass before and after every later task).

- [ ] **Step 3: Commit** — `git add tests/data-safety.test.mjs package.json && git commit -m "Test: data-safety baseline for the redesign"`

### Task 2: Theme foundation — tokens, fonts, base components

**Files:**
- Create: `vendor/fonts/` — `fraunces-latin-{400,600}-normal.woff2`, `fraunces-latin-400-italic.woff2`, `source-sans-3-latin-{400,600}-normal.woff2`, `OFL.txt` (from npm `@fontsource/fraunces`, `@fontsource/source-sans-3`; copy files only, no dependency)
- Create: `tests/theme.test.js`
- Modify: `styles.css` (tokens, `@font-face`, base type, buttons, inputs, cards, dialogs, `#banner`, `.toast`, `.offline-badge`, `h1`/`h2`, section-label style), `sw.js` (add font files to `SHELL_FILES`, bump), `tests/sw.test.js`

**Interfaces:**
- Produces CSS tokens used by later tasks: `--bg --card --fg --muted --accent --accent-fg --label --border --link --danger --serif --sans`, plus classes `.eyebrow` (small letter-spaced caps, `--label`), `.section-label` (same with trailing thin rule; applied to `h2` inside `#view` by default).

- [ ] **Step 1: Write failing tests**
  - `tests/theme.test.js`: parse `styles.css` `:root{}` and the `prefers-color-scheme: dark` `:root{}`; assert contrast ratio (WCAG relative luminance) ≥ 4.5 for `--fg`, `--muted`, `--label`, `--link`, `--accent` against both `--bg` and `--card`, in light and dark; assert `--accent-fg` on `--accent` ≥ 4.5; assert each `@font-face` has `font-display: swap` and that `--serif`/`--sans` stacks end in a generic `serif`/`sans-serif`.
  - `tests/sw.test.js`: `every vendor/fonts/*.woff2 is precached in SHELL_FILES`.
- [ ] **Step 2: Run** `npm test` — expect the new tests to FAIL.
- [ ] **Step 3: Implement** tokens and base styles in `styles.css`; vendor fonts; update `sw.js`.
- [ ] **Step 4: Run** `npm test && npm run e2e` — all pass (including Task 1).
- [ ] **Step 5: Commit** — `"Theme: heritage tokens, self-hosted fonts, base components"`

### Task 3: Drawn icons and navigation

**Files:**
- Create: `js/icons.js` (add to `SHELL_FILES`)
- Modify: `js/app.js` (TABS third column becomes an icon name; `buildNav` uses `icon()`), `styles.css` (nav: paper card bar on phones, sidebar ≥800px with active item in `--accent`)
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Produces: `icon(name: string, size = 20): SVGSVGElement` — `aria-hidden="true"`, `stroke="currentColor"`, 24×24 viewBox, line style. Names: `today, itinerary, map, bookings, places, todo, settings, sight, food, lodging, flight, car, other, pin, ext, bed`. Unknown name → `other`.

- [ ] **Step 1: Failing e2e test** `nav: drawn icons, no emoji` — `#nav a` count 7, each contains one `svg`, and `#nav` textContent matches none of `☀☰⌖✈★✓⚙`.
- [ ] **Step 2: Run** `npm run e2e` — FAIL.
- [ ] **Step 3: Implement** `js/icons.js` (build with `document.createElementNS`), wire into nav.
- [ ] **Step 4: Run** `npm test && npm run e2e` — pass.
- [ ] **Step 5: Commit** — `"Nav: drawn line icons"`

### Task 4: Day heading + timeline (Today and Itinerary)

**Files:**
- Create: `js/views/timeline.js` (add to `SHELL_FILES`)
- Modify: `js/entries.js`, `js/views/today.js`, `js/views/itinerary.js`, `styles.css`
- Test: `tests/logic.test.js` (or new `tests/entries.test.js`), `tests/e2e.test.mjs`

**Interfaces:**
- Consumes: `icon()` from Task 3; `itemsForDay` entries `{ kind, time, item }`.
- Produces:
  - `fmtLongDay(iso: string): string` in `entries.js` → `'Wednesday 3 June'` for `'2027-06-03'`.
  - `entryParts(e): { time: string, title: string, sub: string, cat: 'sight'|'food'|'lodging'|'flight'|'car'|'other', mustSee: boolean }` in `entries.js`. `title`/`sub` carry the same information `entryLabel` shows today (e.g. flight: title `'Flight BA286'`, sub `'SFO → LHR'`; check-in: title hotel name, sub `'Check in'`; place: title name, sub = place type label; `cat` for places = `item.type` mapped to the six cats).
  - `timeline(entries): HTMLOListElement` in `timeline.js` → `ol.timeline > li.tl.cat-<cat>` with `time.tl-time` (empty when no time), `span.tl-dot` (icon), `div.tl-body > b.tl-title + small.tl-sub`; star prefix when `mustSee`.
- [ ] **Step 1: Failing unit tests** — `fmtLongDay('2027-06-03') === 'Wednesday 3 June'`; `entryParts` for each of the 7 kinds returns the title/sub/cat above; an untimed place gives `time === ''`; `entryLabel` unchanged (existing tests still pass).
- [ ] **Step 2: Failing e2e tests**
  - `today: guidebook heading` — during the trip (clock fixed to day 3 of a 10-day trip), `#view .eyebrow` text is `'Day 3 of 10'` and `h1` is `'Wednesday 3 June'`; before the trip `h1` contains `'days to go'`; with no dates the set-dates button still shows.
  - `timeline: long and untimed entries` — seed an 80-char place name with no time; at 360px wide `document.documentElement.scrollWidth <= 360`, the row has no text `'undefined'`.
  - Itinerary shows one `ol.timeline` per day that has entries.
- [ ] **Step 3: Run** — FAIL.
- [ ] **Step 4: Implement.** Today order: eyebrow + h1, weather card, "Today's plan" timeline, "Tonight" card (bed icon, name, address, check-in, confirmation + Copy, link, Directions), mini map, quick buttons. Itinerary: each day card gets `h2` "Day N · Wednesday 3 June", timeline, "Staying at …" line; Unscheduled uses the timeline too.
- [ ] **Step 5: Run** `npm test && npm run e2e` — pass (Task 1 included).
- [ ] **Step 6: Commit** — `"Today & Itinerary: guidebook heading and timeline"`

### Task 5: Places, Ideas, Bookings and sub-tabs

**Files:**
- Modify: `js/views/places.js`, `js/views/bookings.js`, `styles.css`
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Consumes: `icon()`.
- Produces: idea card markup `article.card.idea > div.tag.cat-<type> (icon + label) + h3 + p.note + ul.highlights + div.idea-row (a.more-info + button Add)`. Labels: `sight → 'History'`, `food → 'Food'`, else capitalised type.
- [ ] **Step 1: Failing e2e tests** — Stonehenge idea card has `.tag` text `'History'`, Borough Market `'Food'`; `.more-info` and the Add button share one `.idea-row`; sub-tab buttons keep `aria-pressed` and the active one has a visible bottom border (computed `border-bottom-width` ≥ 2px). Existing ideas/bookings tests still pass.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** Serif names (`h3`), italic serif `.note`, star in `--label`, underlined `.subtabs`, booking cards with a small kind icon.
- [ ] **Step 4: Run** `npm test && npm run e2e` — pass.
- [ ] **Step 5: Commit** — `"Places & Bookings: guidebook cards and tabs"`

### Task 6: Remaining screens, visual check, publish

**Files:**
- Modify: `styles.css` (weather card, to-do, settings, map controls, chips, pin colours in the new palette, Leaflet popup text colour in dark mode, dialogs), `README.md` + `docs/screenshots/today-phone.png`, `sw.js` (bump)
- [ ] **Step 1:** Screenshot every tab (and Bookings/Places sub-tabs, an open edit dialog, map) at 360/390/820/1280, light and dark, using a script in the scratchpad modelled on `shots-*.cjs`. Fix anything unreadable, clipped or misaligned.
- [ ] **Step 2: Run** `npm test && npm run e2e` — all pass, including the Task 1 data-safety suite.
- [ ] **Step 3: Commit and push** to `main` (`git -c push.negotiate=true push origin uk-trip-planner:main`); confirm with `gh run list --repo adcarroll9199/uk-trip-planner --limit 1` that the Pages deploy succeeded (if it fails with "artifact metadata", wait ~4 min and `gh workflow run pages.yml --repo adcarroll9199/uk-trip-planner --ref main`).
