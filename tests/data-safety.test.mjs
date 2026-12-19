// Data-safety baseline for the heritage redesign. Written against the pre-redesign UI and
// kept passing through every later task: restyling must never hide, drop or alter saved data.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { FIELDS } from '../js/schema.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json',
};

const TRAVELERS = ['Alice', 'Bob', 'Carol', 'Dan', 'Eve'];
const LONG_NAME = 'The Extraordinarily Long-Named Heritage Coaching Inn and Posting House of Little Westerham-on-Thames';

// Every field in FIELDS (js/schema.js) filled with a distinctive value, plus one place with no time.
export const FULL_SEED = {
  settings: { name: 'Heritage Britain 2027', start: '2027-06-01', end: '2027-06-08', travelers: TRAVELERS },
  flights: [{
    id: 'f1', airline: 'British Airways', number: 'BA286',
    fromName: 'SFO', fromLoc: { lat: 37.6213, lng: -122.379 },
    toName: 'LHR', toLoc: { lat: 51.47, lng: -0.4543 },
    departDate: '2027-06-01', departTime: '16:45', arriveDate: '2027-06-02', arriveTime: '11:05',
    confirmation: 'CONF-FLIGHT-42', travelers: ['Alice', 'Carol'],
    notes: 'Window seats\nVegetarian meals',
  }],
  lodging: [{
    id: 'l1', name: LONG_NAME, address: '12 Abbey Lane, Bath BA1 1AA', loc: { lat: 51.3811, lng: -2.359 },
    checkIn: '2027-06-02', checkInTime: '15:30', checkOut: '2027-06-05', checkOutTime: '10:30',
    confirmation: 'CONF-LODGE-77', cost: 612.5, link: 'https://example.com/lodge-77',
    notes: 'Late arrival ok\nAsk for the garden room',
  }],
  cars: [{
    id: 'c1', company: 'Hertz',
    pickupName: 'Heathrow T5 depot', pickupLoc: { lat: 51.4723, lng: -0.4891 },
    pickupDate: '2027-06-02', pickupTime: '13:00',
    returnName: 'Edinburgh Airport depot', returnLoc: { lat: 55.95, lng: -3.3725 },
    returnDate: '2027-06-08', returnTime: '09:15',
    confirmation: 'CONF-CAR-19', notes: 'Manual gearbox\nSecond driver: Bob',
  }],
  places: [
    {
      id: 'p1', name: 'Roman Baths', type: 'sight', loc: { lat: 51.3811, lng: -2.3590 }, mustSee: true,
      day: '2027-06-03', time: '10:00', link: 'https://example.com/roman-baths',
      notes: 'Hot springs since AD 70\nAudio guide included',
    },
    { id: 'p2', name: 'Sally Lunn\'s Eating House', type: 'food', loc: { lat: 51.3822, lng: -2.3586 }, mustSee: false, day: '2027-06-03', link: 'https://example.com/sally-lunns', notes: 'Famous bun' },
  ],
  todos: [{ id: 't1', text: 'Renew passports', assignee: 'Bob', due: '2027-05-15', done: false }],
};

// Seeded field VALUES (not composed labels) that each screen shows on the current code.
export const VISIBLE = {
  Today: [LONG_NAME, '12 Abbey Lane, Bath BA1 1AA', 'CONF-LODGE-77', 'https://example.com/lodge-77', 'Roman Baths', "Sally Lunn's Eating House"],
  Itinerary: ['BA286', 'SFO', 'LHR', 'Hertz', LONG_NAME, 'Roman Baths', "Sally Lunn's Eating House"],
  Bookings: {
    Lodging: [LONG_NAME, '12 Abbey Lane, Bath BA1 1AA', 'CONF-LODGE-77', 'https://example.com/lodge-77'],
    Flights: ['British Airways', 'BA286', 'SFO', 'LHR', 'Alice', 'Carol', 'CONF-FLIGHT-42'],
    Car: ['Hertz', 'Heathrow T5 depot', 'Edinburgh Airport depot', 'CONF-CAR-19'],
  },
  Places: {
    'My Places': [
      'Roman Baths', 'sight', 'Hot springs since AD 70', 'Audio guide included', 'https://example.com/roman-baths',
      "Sally Lunn's Eating House", 'food', 'Famous bun', 'https://example.com/sally-lunns',
    ],
  },
  'To-do': ['Renew passports', 'Bob'],
  Settings: [], // Settings shows its values in inputs; checked separately below
};

let server, browser, base;

before(async () => {
  server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      res.writeHead(404); res.end('nf'); return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await new Promise((r) => server?.close(r));
});

// Fresh page on #demo with FULL_SEED, clock fixed inside the trip so Today shows the during-trip view.
async function seededPage() {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await ctx.route(/tile\.openstreetmap\.org|nominatim|bigdatacloud|open-meteo/, (r) => r.abort());
  await page.clock.setFixedTime(new Date('2027-06-03T09:00:00'));
  await page.addInitScript((s) => {
    localStorage.setItem('tripName:demo', 'Traveler 1');
    window.__seed = JSON.parse(JSON.stringify(s));
  }, FULL_SEED);
  await page.goto(base + '#demo');
  await page.locator('nav').waitFor();
  return page;
}

const goTab = (page, name) => page.locator('nav').getByRole('link', { name }).click();
const subTab = (page, name) => page.locator('.subtabs').getByRole('button', { name, exact: true }).click();
const viewText = (page) => page.locator('#view').textContent();

// Visit one screen (and sub-tab) and return its text.
async function visit(page, tabName, sub) {
  await goTab(page, tabName);
  await page.getByRole('heading', { level: 1, name: tabName }).waitFor();
  if (sub) await subTab(page, sub);
  return viewText(page);
}

// Every [tab, sub-tab|undefined, strings] triple in VISIBLE.
function screens() {
  const out = [];
  for (const [tabName, v] of Object.entries(VISIBLE)) {
    if (Array.isArray(v)) out.push([tabName, undefined, v]);
    else for (const [sub, strings] of Object.entries(v)) out.push([tabName, sub, strings]);
  }
  return out;
}

describe('data safety baseline', () => {
  test('every screen still shows what it showed before the redesign', async () => {
    const page = await seededPage();
    for (const [tabName, sub, strings] of screens()) {
      const text = await visit(page, tabName, sub);
      for (const s of strings) assert.ok(text.includes(s), `${tabName}${sub ? ' / ' + sub : ''} should show "${s}"`);
    }
    // Settings shows its values inside inputs, not as text.
    await goTab(page, 'Settings');
    assert.equal(await page.getByLabel('Trip name').inputValue(), FULL_SEED.settings.name);
    assert.equal(await page.locator('#set_start').inputValue(), FULL_SEED.settings.start);
    assert.equal(await page.locator('#set_end').inputValue(), FULL_SEED.settings.end);
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('every field of every item is reachable in its edit form', async () => {
    const page = await seededPage();
    // How to reach each collection's cards.
    const open = {
      flights: async (it) => { await goTab(page, 'Bookings'); await subTab(page, 'Flights'); await page.locator('.card').first().click(); },
      lodging: async (it) => { await goTab(page, 'Bookings'); await subTab(page, 'Lodging'); await page.locator('.card').first().click(); },
      cars: async (it) => { await goTab(page, 'Bookings'); await subTab(page, 'Car'); await page.locator('.card').first().click(); },
      places: async (it) => { await goTab(page, 'Places'); await subTab(page, 'My Places'); await page.locator('.card', { hasText: it.name }).first().click(); },
      todos: async (it) => { await goTab(page, 'To-do'); await page.locator('.todo-text', { hasText: it.text }).click(); },
    };
    for (const [coll, fields] of Object.entries(FIELDS)) {
      for (const item of FULL_SEED[coll]) {
        await open[coll](item);
        const dlg = page.locator('dialog.form-dialog');
        await dlg.waitFor();
        for (const f of fields) {
          const v = item[f.key];
          if (v === undefined || v === '' || v === null) continue;
          const where = `${coll}.${f.key}`;
          const field = dlg.locator('label.field', { has: page.locator('span', { hasText: new RegExp('^' + f.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) });
          if (f.type === 'location') {
            const summary = (await field.locator('.loc-summary').textContent()).trim();
            assert.ok(summary && !/^No location set$/.test(summary), `${where}: location widget should show something, got "${summary}"`);
          } else if (f.type === 'travelers') {
            const checked = await field.locator('input[type=checkbox]').evaluateAll((bs) => bs.filter((b) => b.checked).map((b) => b.value));
            assert.deepEqual(checked, v, where);
          } else if (f.type === 'checkbox') {
            assert.equal(await field.locator('input[type=checkbox]').isChecked(), v, where);
          } else if (f.type === 'select') {
            assert.equal(await field.locator('select').inputValue(), v, where);
          } else if (f.type === 'textarea') {
            assert.equal(await field.locator('textarea').inputValue(), v, where);
          } else {
            assert.equal(await field.locator('input').inputValue(), String(v), where);
          }
        }
        await dlg.getByRole('button', { name: 'Cancel' }).click();
        await dlg.waitFor({ state: 'detached' });
      }
    }
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('visiting every screen does not change stored data', async () => {
    const page = await seededPage();
    for (const [tabName, sub] of screens()) await visit(page, tabName, sub);
    await visit(page, 'Map');
    await visit(page, 'Places', 'Ideas');
    await visit(page, 'Places', 'My Places');
    const data = await page.evaluate(() => JSON.parse(JSON.stringify(window.__store.data)));
    const ignore = new Set(['editedBy', 'editedAt', 'updatedAt']);
    const strip = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !ignore.has(k)));
    const byId = (a, b) => String(a.id).localeCompare(String(b.id));
    for (const coll of ['flights', 'lodging', 'cars', 'places', 'todos']) {
      assert.deepEqual(data[coll].map(strip).sort(byId), FULL_SEED[coll].map(strip).sort(byId), coll);
    }
    assert.deepEqual(strip(data.settings), FULL_SEED.settings, 'settings');
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });
});
