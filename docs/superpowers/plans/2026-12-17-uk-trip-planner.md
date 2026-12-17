# UK Trip Planner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A shared, offline-capable trip planner web app for 5 travelers, reached by private link, hosted on GitHub Pages with Firestore sync.

**Architecture:** Static site with plain ES modules and no build step. All data access goes through one `store` interface that has two backends: Firestore (real use) and in-memory (tests and demo mode via `#demo`). Pure date/grouping logic lives in `js/logic.js` and is unit-tested with `node --test`. UI is checked with Playwright against the demo backend.

**Tech Stack:** HTML/CSS/JS modules, Leaflet 1.9 (vendored in `vendor/leaflet/`), Firebase JS SDK v10 modular (loaded from `https://www.gstatic.com/firebasejs/10.12.2/` only when configured), OpenStreetMap tiles, Nominatim search, service worker, Node 18+ `node:test`, Playwright (pre-installed).

**Spec:** `docs/2026-12-17-uk-trip-planner-design.md`

## Global Constraints
- No accounts or logins. Access is via the `#<tripcode>` hash. The trip code is 20+ chars from `crypto.getRandomValues`, alphabet `[a-z0-9]`.
- Firestore path: `trips/{tripCode}/{collection}/{id}`. Collections: `flights`, `lodging`, `cars`, `places`, `todos`. Trip settings live in the doc `trips/{tripCode}` (fields `name`, `start`, `end`, `travelers`: string[5]).
- One Firestore document per item. Never write whole lists.
- Every saved item has `editedBy` (current device's name) and `editedAt` (ms timestamp).
- Dates are stored as `YYYY-MM-DD` strings and times as `HH:MM` strings, both local times as entered. No timezone conversion.
- Pin types and colors: lodging `#7c3aed`, sight `#2563eb`, food `#ea580c`, airport `#0891b2`, car `#16a34a`, other `#6b7280`. Must-see pins show a ★.
- All user-entered text is rendered via `textContent`, never `innerHTML`.
- Mobile-first: bottom tab bar under 800px wide, side nav at 800px and above. Tap targets at least 44px. Supports light and dark via `prefers-color-scheme`.
- Free services only. Nominatim calls send at most 1 request/second, use `countrycodes=gb`, and wait 400ms after typing stops before searching.

## Review Focus
1. Opening the app with no `#tripcode` should offer "Start a new trip" (generate code, set hash) rather than crash. Tested in Task 6 e2e `no-hash`.
2. A lodging stay spans nights: on its check-out day it should show as "check-out" in Today, not as tonight's lodging. Tested in Task 1 `lodgingForNight`.
3. Items with no date (unscheduled places, undated to-dos) must still appear in lists and on the map, never vanish. Tested in Task 1 `itemsForDay` and Task 6 e2e.
4. Before or after the trip dates, Today should show a countdown or "trip complete", not an empty day. Tested in Task 1 `todayMode`.
5. Text with `<script>` or HTML in a name must display literally. Tested in Task 6 e2e `xss`.

---

### Task 1: Pure trip logic

**Files:** Create `js/logic.js`, `tests/logic.test.js`, `package.json` (`"type":"module"`, script `"test": "node --test tests/"`)

**Interfaces — Produces:**
- `newTripCode(): string`: 24 chars of `[a-z0-9]`
- `parseTripCode(hash: string): string|null`: accepts `#abc...` and returns the code if it matches `/^[a-z0-9]{20,}$/` (or the literal `demo`), otherwise null
- `tripDays(start: string, end: string): string[]`: inclusive list of dates. Returns `[]` if either is missing or end < start
- `lodgingForNight(lodging: Lodging[], date: string): Lodging|null`: the stay where `checkIn <= date < checkOut`
- `itemsForDay(data: TripData, date: string): DayEntry[]`, where `DayEntry = {kind:'flight'|'lodging-in'|'lodging-out'|'car-pickup'|'car-return'|'place', time:string|null, item}`, sorted by time with nulls last. Undated places are excluded here.
- `todayMode(settings, todayISO: string): {mode:'before', daysUntil:number}|{mode:'during', date:string}|{mode:'after'}|{mode:'unset'}`
- `sortTodos(todos): Todo[]`: not-done first, then by due date (no date last), then by text
- `localISODate(d: Date): string`

- [ ] **Step 1: Write failing tests** covering: `newTripCode()` length is 24 and matches the alphabet. `parseTripCode('#demo')==='demo'`. `parseTripCode('#short')===null`. `tripDays('2027-06-01','2027-06-03')` has length 3. `lodgingForNight` with a stay from 06-01 to 06-03 returns it for 06-02 and null for 06-03. `itemsForDay` on 06-03 yields `lodging-out` plus a flight at 09:00 before a place with time null. `todayMode` cases: before → `daysUntil` 5; during; after; unset when no start. `sortTodos` puts done items last.
- [ ] **Step 2:** `npm test` → FAIL (module not found)
- [ ] **Step 3:** Implement `js/logic.js`. Do date math on `YYYY-MM-DD` via UTC `Date` to avoid DST shifts.
- [ ] **Step 4:** `npm test` → all pass
- [ ] **Step 5:** Commit `add trip logic`

### Task 2: Store with memory + Firestore backends

**Files:** Create `js/store.js`, `js/firestore-backend.js`, `js/config.js`, `firestore.rules`, `tests/store.test.js`

**Interfaces — Produces:**
- `createMemoryBackend(seed?: object)` and `createFirestoreBackend(firebaseConfig, tripCode)`. Both implement `{ watch(coll, cb): unsubscribe, watchSettings(cb): unsubscribe, add(coll, obj): Promise<id>, update(coll, id, patch), remove(coll, id), saveSettings(patch), onStatus(cb) }`. `cb` receives an array of `{id, ...fields}`. `onStatus` reports `'online'|'offline'`.
- `createStore(backend, getUserName: () => string)`: same API, but `add`/`update` stamp `editedBy` and `editedAt`. It also keeps `store.data = {flights, lodging, cars, places, todos, settings}` live and exposes `store.subscribe(fn)`, which is called after any change.
- `js/config.js` exports `firebaseConfig = null` with a comment showing where to paste the config.
- Firestore backend: `initializeFirestore(app, {localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})})`, `onSnapshot` with `includeMetadataChanges`, and status from `navigator.onLine` plus window events.
- `firestore.rules`: allow read/write on `trips/{trip}` and `trips/{trip}/{coll}/{id}` only when `trip.size() >= 20`. Deny `list` on the `trips` collection itself. Use `match /trips/{trip} { allow get, create, update: if trip.size() >= 20; }`, and allow read/write on subcollection docs with the same condition.

- [ ] **Step 1: Failing tests (memory backend via createStore):** after `add('todos', {text:'Book car'})`, `store.data.todos[0]` has `editedBy` equal to the name returned by `getUserName` and a numeric `editedAt`. `update` merges fields. `remove` deletes. The subscriber fires on each change.
- [ ] **Step 2:** `npm test` → FAIL
- [ ] **Step 3:** Implement. The Firestore backend dynamically `import()`s the SDK URLs, so the memory path never touches the network.
- [ ] **Step 4:** `npm test` → pass
- [ ] **Step 5:** Commit `add store backends`

### Task 3: App shell, navigation, identity, settings, offline

**Files:** Create `index.html`, `styles.css`, `js/app.js`, `js/ui.js`, `js/views/settings.js`, `manifest.webmanifest`, `sw.js`, `icons/icon.svg`, `icons/icon-192.png`, `icons/icon-512.png`. Vendor Leaflet: `npm pack leaflet@1.9.4`, then copy `dist/` to `vendor/leaflet/`.

**Interfaces:**
- Consumes: `parseTripCode`, `newTripCode`, `createStore`, both backends, `firebaseConfig`.
- Produces: `ui.js`: `el(tag, props, ...children)`, a DOM helper that sets text via `textContent`; `openForm({title, fields, values, onSave, onDelete})`; `toast(msg)`. A view module contract: `export function render(root, store, ctx)`, where `ctx = {go(tab, param?), userName, map helpers}`. Tabs: `today`, `itinerary`, `map`, `bookings`, `places`, `todo`, `settings`.
- Field schema for `openForm`: `{key, label, type:'text'|'textarea'|'date'|'time'|'number'|'url'|'select'|'checkbox'|'location'|'travelers', options?}`. The `location` type is provided by Task 5 (`js/geocode.js`) and falls back to plain lat/lng number inputs until then.

- [ ] **Step 1:** Write `tests/e2e.test.mjs` (Playwright and `node:test`, serving the folder with a tiny `http.createServer` static server). It covers:
  - `no-hash`: page shows a "Start a new trip" button.
  - `identity`: at `#demo`, a "Who are you?" dialog appears with names; after picking "Traveler 1", it's not shown on reload.
  - `nav`: clicking each tab shows a heading with the tab name.
  - At a 390×844 viewport, the tab bar is at the bottom.
- [ ] **Step 2:** Run `node --test tests/e2e.test.mjs` → FAIL
- [ ] **Step 3:** Implement:
  - Demo mode uses the memory backend with settings `{name:'UK Trip (demo)', travelers:['Traveler 1'..'Traveler 5']}`.
  - With no config and a real code, show a banner saying "Firebase not set up yet. See README".
  - Settings view: trip name, start/end dates, the five names, "Copy share link", and "Change who I am".
  - The device name is stored in `localStorage['tripName:'+code]`.
  - `sw.js` caches the app shell (cache-first, versioned cache name) and OSM tiles (stale-while-revalidate, capped at 1500 entries by evicting the oldest). It skips Nominatim and Firestore requests.
  - An offline badge comes from `store.onStatus`.
- [ ] **Step 4:** e2e passes
- [ ] **Step 5:** Commit `add app shell`

### Task 4: Bookings, To-do, Places + Ideas views

**Files:** Create `js/schema.js`, `js/views/bookings.js`, `js/views/todo.js`, `js/views/places.js`, `js/ideas.js`

**Interfaces:**
- Produces: `schema.js` exports `FIELDS = {flights, lodging, cars, places, todos}` (field arrays per spec "Records"). Flights: `airline, number, fromName, fromLoc(location), toName, toLoc(location), departDate, departTime, arriveDate, arriveTime, confirmation, travelers, notes`. Lodging: `name, address, loc, checkIn, checkInTime, checkOut, checkOutTime, confirmation, cost, link, notes`. Cars: `company, pickupName, pickupLoc, pickupDate, pickupTime, returnName, returnLoc, returnDate, returnTime, confirmation, notes`. Places: `name, type(select of pin types), loc, mustSee(checkbox), day(date), time, link, notes`. Todos: `text, assignee(select of travelers), due(date), done`.
- `ideas.js` exports `IDEAS: {name, type, lat, lng, region, note}[]` with about 30 well-known UK sights, covering England, Scotland, Wales and Northern Ireland, plus London highlights.

- [ ] **Step 1:** Add e2e tests:
  - Add a lodging "Test Inn" and see a card with "Test Inn" and its confirmation.
  - Add to-do "Buy adapters" assigned to Traveler 2, tick it, and it moves below an unticked one.
  - In Places → Ideas, tap "Add" on "Stonehenge", and it appears in My Places.
  - `xss`: a place named `<img src=x onerror=alert(1)>` renders literally (check `textContent`, and no `img` element is created).
  - Undated place still listed.
- [ ] **Step 2:** FAIL
- [ ] **Step 3:** Implement. Cards show "edited by X". Each card has a copy button next to its confirmation number.
- [ ] **Step 4:** pass
- [ ] **Step 5:** Commit `add bookings, todo, places`

### Task 5: Map, location search, Today and Itinerary

**Files:** Create `js/views/map.js`, `js/geocode.js`, `js/pins.js`, `js/views/today.js`, `js/views/itinerary.js`

**Interfaces:**
- Consumes: `itemsForDay`, `lodgingForNight`, `todayMode`, `tripDays`, `FIELDS`.
- Produces:
  - `pins.js`: `allPins(data): {id, coll, type, mustSee, lat, lng, title, day|null}[]`. Gathers places, lodging, car pickup/return points (type car) and flight airports (type airport); items without a location are skipped.
  - `geocode.js`: `searchPlaces(q): Promise<{name, lat, lng}[]>` (Nominatim) and the `location` field widget: a search box plus "pick on map".
  - `map.js`: `mountMap(div, pins, {onPick?})` using Leaflet `divIcon` colored circles, with filter chips for type and day, a "Locate me" control, and a press-and-hold (500ms) or right-click handler that drops a pin and opens the new-place form. Each popup has a title, an Edit button and a Directions link (`https://www.google.com/maps/dir/?api=1&destination=lat,lng`).
- Today: renders by `todayMode` (countdown + open to-dos | day view | "trip complete" | prompt to set dates). Day view shows tonight's lodging card (address, check-in, confirmation), the day's entries, and a mini map of the day's pins.
- Itinerary: one section per `tripDays` date with `itemsForDay`, followed by an "Unscheduled" section listing undated places.

- [ ] **Step 1:** Add e2e tests (demo seeded via `window.__seed` before load, trip 2027-06-01..06-05). Use `page.clock.setFixedTime('2027-06-02T10:00')`:
  - Today shows the lodging "Test Inn" (06-01 → 06-03) as tonight's stay.
  - The Map tab renders a `.leaflet-container` with the expected number of `.pin` markers.
  - The Itinerary has 5 day sections plus "Unscheduled".
  - With the clock at 2027-05-28, Today shows "4 days to go".
- [ ] **Step 2:** FAIL
- [ ] **Step 3:** Implement. Leaflet loads from `vendor/leaflet/`. Tiles come from `https://tile.openstreetmap.org/{z}/{x}/{y}.png` with OSM attribution. Unit-test `allPins` in `tests/logic.test.js`, including that an item with no location is skipped.
- [ ] **Step 4:** pass (`npm test` and e2e)
- [ ] **Step 5:** Commit `add map, today, itinerary`

### Task 6: Setup guide and deploy readiness

**Files:** Create `README.md`, `.github/workflows/pages.yml` (deploy static root to GitHub Pages on push to `main`), `.nojekyll`

- [ ] **Step 1:** README in plain language with numbered click-by-click steps:
  1. Create the Firebase project.
  2. Add a Web app and copy the config into `js/config.js`.
  3. Create the Firestore database and paste `firestore.rules`.
  4. Push to GitHub and enable Pages (Source: GitHub Actions).
  5. Open the site, tap "Start a new trip", and share the link.
  6. "Add to Home Screen" on iPhone and Android.
  7. Before the trip: open the map over the areas you'll visit while on Wi-Fi so they're saved for offline use.

  It also includes a "Keep it private" note.
- [ ] **Step 2:** Run the full suite (`npm test`, `node --test tests/e2e.test.mjs`). All pass.
- [ ] **Step 3:** Take phone (390×844) and laptop (1280×800) screenshots of Today, Map and Bookings in demo mode, and review them by eye.
- [ ] **Step 4:** Commit `add setup guide and pages deploy`
