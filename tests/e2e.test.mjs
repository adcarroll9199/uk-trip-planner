import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json',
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

async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 800 }, serviceWorkers: 'block', ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  return page;
}

describe('app shell', () => {
  test('no-hash: offers Start a new trip', async () => {
    const page = await newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(base);
    const btn = await page.getByRole('button', { name: 'Start a new trip' }).boundingBox();
    assert.ok(btn.y >= 0 && btn.y + btn.height <= 844, 'start button in viewport: ' + JSON.stringify(btn));
    assert.equal(await page.locator('#nav').isVisible(), false);
    await page.getByRole('button', { name: 'Start a new trip' }).click();
    await page.waitForFunction(() => /^#[a-z0-9]{20,}$/.test(location.hash));
    // With Firebase configured, the SDK can't load in the offline test sandbox,
    // so the app shows a banner (either "not set up" or a load/database message).
    // Either way the app must boot and say something, never crash silently.
    await page.locator('#banner:not([hidden])').waitFor();
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('identity: asked once, remembered on reload', async () => {
    const page = await newPage();
    await page.goto(base + '#demo');
    const dlg = page.getByRole('dialog', { name: 'Who are you?' });
    await dlg.waitFor();
    for (let i = 1; i <= 5; i++) await dlg.getByRole('button', { name: 'Traveler ' + i }).waitFor();
    await dlg.getByRole('button', { name: 'Traveler 1' }).click();
    await dlg.waitFor({ state: 'hidden' });
    await page.reload();
    await page.locator('h1').first().waitFor();
    assert.equal(await page.getByRole('dialog', { name: 'Who are you?' }).count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('tripName:demo')), 'Traveler 1');
    await page.context().close();
  });

  test('nav: each tab shows its heading', async () => {
    const page = await newPage();
    await page.addInitScript(() => localStorage.setItem('tripName:demo', 'Traveler 1'));
    await page.goto(base + '#demo');
    const nav = page.locator('nav');
    for (const name of ['Today', 'Itinerary', 'Map', 'Bookings', 'Places', 'To-do', 'Settings']) {
      await nav.getByRole('link', { name }).click();
      await page.getByRole('heading', { level: 1, name }).waitFor();
    }
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('nav: drawn icons, no emoji', async () => {
    const page = await newPage();
    await page.addInitScript(() => localStorage.setItem('tripName:demo', 'Traveler 1'));
    await page.goto(base + '#demo');
    await page.locator('#nav a').first().waitFor();
    assert.equal(await page.locator('#nav a').count(), 7);
    for (const a of await page.locator('#nav a').all()) assert.equal(await a.locator('svg').count(), 1);
    assert.doesNotMatch(await page.locator('#nav').textContent(), /[☀☰⌖✈★✓⚙]/);
    await page.context().close();
  });

  test('tab bar is at the bottom on a phone, side nav on desktop', async () => {
    const page = await newPage({ viewport: { width: 390, height: 844 } });
    await page.addInitScript(() => localStorage.setItem('tripName:demo', 'Traveler 1'));
    await page.goto(base + '#demo');
    const nav = page.locator('nav');
    await nav.waitFor();
    const box = await nav.boundingBox();
    assert.ok(box.y + box.height >= 844 - 1 && box.y > 400, 'bottom bar: ' + JSON.stringify(box));
    await page.setViewportSize({ width: 1000, height: 800 });
    const side = await nav.boundingBox();
    assert.ok(side.x < 5 && side.width < 300 && side.height > 400, 'side nav: ' + JSON.stringify(side));
    await page.context().close();
  });

  test('settings: edit name and travelers, change identity', async () => {
    const page = await newPage();
    await page.addInitScript(() => localStorage.setItem('tripName:demo', 'Traveler 1'));
    await page.goto(base + '#demo');
    await page.locator('nav').getByRole('link', { name: 'Settings' }).click();
    await page.getByLabel('Trip name').fill('Britain 2027');
    await page.getByLabel('Traveler 2 name').fill('Sam');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Saved').waitFor();
    await page.getByRole('button', { name: 'Change who I am' }).click();
    const dlg = page.getByRole('dialog', { name: 'Who are you?' });
    await dlg.getByRole('button', { name: 'Sam' }).click();
    assert.equal(await page.evaluate(() => localStorage.getItem('tripName:demo')), 'Sam');
    await page.context().close();
  });
});

describe('static assets', () => {
  test('manifest, icons, leaflet, sw are served', async () => {
    for (const f of ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon.svg',
      'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'sw.js']) {
      const r = await fetch(base + f);
      assert.equal(r.status, 200, f);
    }
  });

  test('service worker registers and activates', async () => {
    const page = await newPage({ serviceWorkers: 'allow' });
    await page.addInitScript(() => localStorage.setItem('tripName:demo', 'Traveler 1'));
    await page.goto(base + '#demo');
    const ok = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return !!reg.active;
    });
    assert.ok(ok);
    await page.context().close();
  });

  test('service worker serves a cached OSM tile when the network is gone', async () => {
    const page = await newPage({ serviceWorkers: 'allow' });
    await page.addInitScript(() => localStorage.setItem('tripName:demo', 'Traveler 1'));
    await page.goto(base + '#demo');
    await page.evaluate(() => navigator.serviceWorker.ready);
    if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const url = 'https://tile.openstreetmap.org/1/0/0.png';
    const get = () => page.evaluate(async (u) => {
      try { const r = await fetch(u); return r.ok ? (await r.blob()).size : -1; } catch { return -2; }
    }, url);
    await page.context().route(url, (r) => r.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: png }));
    assert.equal(await get(), png.length);
    await page.waitForTimeout(300);
    await page.context().unroute(url);
    await page.context().route(url, (r) => r.abort());
    assert.equal(await get(), png.length);
    await page.context().close();
  });
});

async function demoPage(seed) {
  const page = await newPage();
  await page.addInitScript((s) => {
    localStorage.setItem('tripName:demo', 'Traveler 1');
    if (s) window.__seed = s;
  }, seed);
  await page.goto(base + '#demo');
  return page;
}
const tab = (page, name) => page.locator('nav').getByRole('link', { name }).click();

describe('bookings, todo, places', () => {
  test('lodging: add Test Inn and see card with confirmation', async () => {
    const page = await demoPage();
    await tab(page, 'Bookings');
    await page.getByRole('button', { name: 'Lodging' }).click();
    await page.getByRole('button', { name: 'Add' }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByLabel('Name', { exact: true }).fill('Test Inn');
    await dlg.getByLabel('Confirmation').fill('ABC123');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.locator('.card', { hasText: 'Test Inn' }).getByText('ABC123').waitFor();
    await page.locator('.card', { hasText: 'Test Inn' }).getByText('edited by Traveler 1').waitFor();
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('todo: add, assign, tick moves below unticked', async () => {
    const page = await demoPage();
    await tab(page, 'To-do');
    const quick = page.getByLabel('Quick add to-do');
    await quick.fill('Buy adapters');
    await quick.press('Enter');
    await quick.fill('Book tickets');
    await quick.press('Enter');
    await page.getByText('Buy adapters').click();
    const dlg = page.getByRole('dialog');
    await dlg.getByLabel('Assignee').selectOption('Traveler 2');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.locator('.todo', { hasText: 'Buy adapters' }).getByText('Traveler 2').waitFor();
    await page.locator('.todo', { hasText: 'Buy adapters' }).getByRole('checkbox').check();
    await page.waitForFunction(() => {
      const t = [...document.querySelectorAll('.todo')].map((n) => n.textContent);
      return t.length === 2 && t[0].includes('Book tickets') && t[1].includes('Buy adapters');
    });
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('todo: checkbox is small but keeps a 44px tap area', async () => {
    const page = await demoPage({ todos: [{ text: 'Pack chargers', done: false }] });
    await tab(page, 'To-do');
    const box = await page.getByRole('checkbox').first().boundingBox();
    const tap = await page.locator('.todo .tick').first().boundingBox();
    assert.ok(box.width <= 24 && box.height <= 24, 'box ' + JSON.stringify(box));
    assert.ok(tap.width >= 44 && tap.height >= 44, 'tap ' + JSON.stringify(tap));
    // Tapping the edge of the tap area (not the box itself) still ticks it
    await page.mouse.click(tap.x + 3, tap.y + 3);
    assert.equal(await page.getByRole('checkbox').first().isChecked(), true);
    await page.context().close();
  });

  test('ideas: Add Stonehenge appears in My Places', async () => {
    const page = await demoPage();
    await tab(page, 'Places');
    await page.getByRole('button', { name: 'Ideas' }).click();
    const idea = page.locator('.card', { hasText: 'Stonehenge' });
    const info = idea.getByRole('link', { name: /More info about Stonehenge/ });
    assert.equal(await info.getAttribute('href'), 'https://www.english-heritage.org.uk/visit/places/stonehenge/');
    assert.equal(await info.getAttribute('target'), '_blank');
    assert.equal(await info.getAttribute('rel'), 'noopener');
    assert.equal(await page.locator('.card.idea').count(), await page.locator('.card.idea a.more-info').count());
    assert.equal(await idea.locator('.highlights li').count(), 2);
    assert.match(await idea.locator('.highlights').textContent(), /Wales/);
    await idea.getByRole('button', { name: 'Add' }).click();
    await page.locator('.card', { hasText: 'Stonehenge' }).getByRole('button', { name: 'Added' }).waitFor();
    await page.getByRole('button', { name: 'My Places' }).click();
    const saved = page.locator('.card', { hasText: 'Stonehenge' });
    await saved.getByRole('link', { name: 'https://www.english-heritage.org.uk/visit/places/stonehenge/' }).waitFor();
    assert.match(await saved.locator('.notes').textContent(), /\n• Built in stages/);
    await page.context().close();
  });

  test('ideas: guidebook cards (tag, one action row) and underlined sub-tabs', async () => {
    const page = await demoPage();
    await tab(page, 'Places');
    await page.getByRole('button', { name: 'Ideas' }).click();
    assert.equal((await page.locator('.card', { hasText: 'Stonehenge' }).locator('.tag').textContent()).trim(), 'History');
    assert.equal((await page.locator('.card', { hasText: 'Borough Market' }).locator('.tag').textContent()).trim(), 'Food');
    const row = page.locator('.card', { hasText: 'Stonehenge' }).locator('.idea-row');
    assert.equal(await row.locator('a.more-info').count(), 1);
    assert.equal(await row.getByRole('button', { name: 'Add Stonehenge' }).count(), 1);
    const active = page.locator('.subtabs button[aria-pressed="true"]');
    assert.equal(await active.textContent(), 'Ideas');
    const bw = await active.evaluate((b) => parseFloat(getComputedStyle(b).borderBottomWidth));
    assert.ok(bw >= 2, 'active sub-tab underline ' + bw);
    await page.context().close();
  });

  test('xss: place name renders literally', async () => {
    const name = '<img src=x onerror=alert(1)>';
    const page = await demoPage({ places: [{ name, type: 'sight' }] });
    let dialogs = 0;
    page.on('dialog', (d) => { dialogs++; d.dismiss(); });
    await tab(page, 'Places');
    const card = page.locator('.card').first();
    await card.waitFor();
    assert.ok((await card.textContent()).includes(name));
    assert.equal(await page.locator('#view img').count(), 0);
    assert.equal(dialogs, 0);
    await page.context().close();
  });

  test('undated place is still listed', async () => {
    const page = await demoPage({ places: [{ name: 'Loose Castle', type: 'sight' }] });
    await tab(page, 'Places');
    await page.locator('.card', { hasText: 'Loose Castle' }).waitFor();
    await page.getByText('Not scheduled yet').waitFor();
    await page.context().close();
  });
});

const TRIP = {
  settings: { name: 'Britain', start: '2027-06-01', end: '2027-06-05' },
  lodging: [{ id: 'l1', name: 'Test Inn', address: '1 High St', checkIn: '2027-06-01', checkOut: '2027-06-03', checkInTime: '15:00', confirmation: 'CONF99', loc: { lat: 51.5, lng: -0.1 } }],
  flights: [{ id: 'f1', airline: 'BA', number: 'BA117', fromName: 'LHR', toName: 'JFK', departDate: '2027-06-02', departTime: '09:00', arriveDate: '2027-06-02', fromLoc: { lat: 51.47, lng: -0.45 }, toLoc: { lat: 40.64, lng: -73.78 } }],
  places: [
    { id: 'p1', name: 'Tower', type: 'sight', mustSee: true, day: '2027-06-02', loc: { lat: 51.508, lng: -0.076 } },
    { id: 'p2', name: 'Loose Castle', type: 'sight', loc: { lat: 52, lng: -1 } },
    { id: 'p3', name: 'No Loc Place', type: 'food' },
  ],
};

async function tripPage(seed, now) {
  const page = await newPage();
  await page.context().route(/tile\.openstreetmap\.org|nominatim/, (r) => r.abort());
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript((s) => { localStorage.setItem('tripName:demo', 'Traveler 1'); window.__seed = s; }, seed);
  await page.goto(base + '#demo');
  return page;
}

describe('map, today, itinerary', () => {
  test('today: tonight lodging card and day entries', async () => {
    const page = await tripPage(TRIP, '2027-06-02T10:00:00');
    await page.getByText('Tonight').waitFor();
    const card = page.locator('.tonight');
    await card.getByText('Test Inn').waitFor();
    await card.getByText('CONF99').waitFor();
    await card.getByText('1 High St').waitFor();
    const row = page.locator('.timeline li', { hasText: 'Flight BA117' });
    await row.getByText('LHR → JFK').waitFor();
    assert.equal(await row.locator('.tl-time').textContent(), '09:00');
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('today: countdown before trip', async () => {
    const page = await tripPage({ ...TRIP, todos: [{ id: 't1', text: 'Buy adapters' }] }, '2027-05-28T10:00:00');
    await page.getByText('4 days to go').waitFor();
    await page.getByText('Buy adapters').waitFor();
    await page.context().close();
  });

  test('today: complete after, prompt when unset', async () => {
    let page = await tripPage(TRIP, '2027-06-20T10:00:00');
    await page.getByText('Trip complete').waitFor();
    await page.context().close();
    page = await tripPage({ settings: {} }, '2027-06-20T10:00:00');
    await page.getByRole('button', { name: 'Set trip dates' }).click();
    await page.getByRole('heading', { level: 1, name: 'Settings' }).waitFor();
    await page.context().close();
  });

  test('today: guidebook heading', async () => {
    const trip = { ...TRIP, settings: { name: 'T', start: '2027-06-01', end: '2027-06-10' } };
    let page = await tripPage(trip, '2027-06-03T10:00:00');
    await page.locator('#view .eyebrow').getByText('Day 3 of 10', { exact: true }).waitFor();
    assert.equal(await page.locator('#view h1').textContent(), 'Thursday 3 June');
    await page.context().close();
    page = await tripPage(trip, '2027-05-28T10:00:00');
    assert.ok((await page.locator('#view h1').textContent()).includes('days to go'));
    await page.context().close();
    page = await tripPage({ settings: {} }, '2027-06-03T10:00:00');
    await page.getByRole('button', { name: 'Set trip dates' }).waitFor();
    await page.context().close();
  });

  test('today: start date with no end date shows Day 1 of 1, no stray null', async () => {
    const page = await tripPage({ settings: { name: 'T', start: '2027-06-03' } }, '2027-06-03T10:00:00');
    await page.locator('#view .eyebrow').getByText('Day 1 of 1', { exact: true }).waitFor();
    const text = await page.locator('#view').textContent();
    assert.ok(!text.includes('null') && !text.includes('Day 0'), text);
    await page.context().close();
  });

  test('timeline: long and untimed entries', async () => {
    const long = 'L'.repeat(40) + ' ' + 'W'.repeat(39);
    const seed = { ...TRIP, places: [{ id: 'p9', name: long, type: 'sight', mustSee: true, day: '2027-06-02' }] };
    const page = await tripPage(seed, '2027-06-02T10:00:00');
    await page.setViewportSize({ width: 360, height: 800 });
    await page.locator('.timeline li', { hasText: long }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 360);
    for (const t of await page.locator('.timeline li').allTextContents()) assert.ok(!/undefined|null/.test(t), t);
    const row = page.locator('.timeline li', { hasText: long });
    assert.equal(await row.locator('.tl-time').textContent(), '');
    await tab(page, 'Itinerary');
    assert.ok((await page.locator('#view ol.timeline').count()) >= 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 360);
    await page.context().close();
  });

  test('map: renders pins, filters, survives store changes', async () => {
    const page = await tripPage(TRIP, '2027-06-02T10:00:00');
    await tab(page, 'Map');
    await page.locator('.leaflet-container').waitFor();
    assert.equal(await page.locator('.pin').count(), 5); // inn, tower, castle, 2 airports
    assert.equal(await page.locator('.pin.pin-sight.must').count(), 1);
    assert.ok((await page.locator('.pin.must').first().textContent()).includes('★'));
    await page.getByRole('button', { name: 'Airport' }).click();
    assert.equal(await page.locator('.pin').count(), 3);
    await page.getByRole('button', { name: 'Airport' }).click();
    await page.getByLabel('Day').selectOption('Unscheduled');
    assert.equal(await page.locator('.pin').count(), 1);
    await page.getByLabel('Day').selectOption('');
    // map instance survives a store change
    await page.evaluate(() => { document.querySelector('.leaflet-container').dataset.keep = '1'; });
    await tab(page, 'Places');
    await tab(page, 'Map');
    await page.locator('.leaflet-container').waitFor();
    // popup with edit + directions (hide overlapping London pins first)
    await page.getByRole('button', { name: 'Airport' }).click();
    await page.getByRole('button', { name: 'Lodging' }).click();
    await page.locator('.pin.pin-sight.must').click();
    const pop = page.locator('.leaflet-popup');
    await pop.getByText('Tower').waitFor();
    const href = await pop.getByRole('link', { name: 'Directions' }).getAttribute('href');
    assert.ok(href.startsWith('https://www.google.com/maps/dir/?api=1&destination=51.508,'));
    await pop.getByRole('button', { name: 'Edit' }).click();
    await page.getByRole('dialog', { name: 'Edit place' }).waitFor();
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('map: right click adds a place with location', async () => {
    const page = await tripPage(TRIP, '2027-06-02T10:00:00');
    await tab(page, 'Map');
    await page.locator('.leaflet-container').click({ button: 'right', position: { x: 300, y: 250 } });
    const dlg = page.getByRole('dialog', { name: 'Add place' });
    await dlg.waitFor();
    await dlg.getByLabel('Name', { exact: true }).fill('Dropped');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.waitForFunction(() => document.querySelectorAll('.pin').length === 6);
    await page.context().close();
  });

  test('location widget: search results fill the field', async () => {
    const page = await tripPage(TRIP, '2027-06-02T10:00:00');
    await page.context().route(/nominatim/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify([{ display_name: 'Edinburgh Castle, Edinburgh', lat: '55.9486', lon: '-3.1999' }]) }));
    await tab(page, 'Places');
    await page.getByRole('button', { name: 'Add place' }).click();
    const dlg = page.getByRole('dialog', { name: 'Add place' });
    await dlg.getByLabel('Name', { exact: true }).fill('Dun Keep');
    await dlg.getByLabel('Search places').fill('edinburgh castle');
    await dlg.getByRole('button', { name: /Edinburgh Castle/ }).click();
    await dlg.getByText('55.9486').waitFor();
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.locator('.card', { hasText: 'Dun Keep' }).waitFor();
    await tab(page, 'Map');
    await page.waitForFunction(() => document.querySelectorAll('.pin').length === 6);
    await page.context().close();
  });

  test('location widget: network failure message', async () => {
    const page = await tripPage(TRIP, '2027-06-02T10:00:00');
    await tab(page, 'Places');
    await page.getByRole('button', { name: 'Add place' }).click();
    const dlg = page.getByRole('dialog', { name: 'Add place' });
    await dlg.getByLabel('Search places').fill('somewhere');
    await dlg.getByText('Search needs a connection').waitFor();
    await page.context().close();
  });

  test('itinerary: 5 day sections plus Unscheduled', async () => {
    const page = await tripPage(TRIP, '2027-06-02T10:00:00');
    await tab(page, 'Itinerary');
    await page.getByRole('heading', { level: 2, name: 'Unscheduled' }).waitFor();
    assert.equal(await page.locator('#view section.day').count(), 5);
    await page.getByRole('heading', { level: 2, name: 'Day 2 · Wednesday 2 June' }).waitFor();
    await page.locator('section.day', { hasText: 'Wednesday 2 June' }).getByText('Staying at Test Inn').waitFor();
    await page.locator('section.unscheduled', { hasText: 'Loose Castle' }).waitFor();
    await page.locator('section.unscheduled', { hasText: 'No Loc Place' }).waitFor();
    await page.context().close();
  });
});

describe('review fixes', () => {
  test('concurrent edit: untouched fields from another editor survive (bookings)', async () => {
    const page = await demoPage({ lodging: [{ id: 'l1', name: 'Test Inn', address: '1 High St', confirmation: 'OLD' }] });
    await tab(page, 'Bookings');
    await page.getByRole('button', { name: 'Lodging' }).click();
    await page.locator('.card', { hasText: 'Test Inn' }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByLabel('Name', { exact: true }).waitFor();
    // another editor changes the confirmation while the form is open
    await page.evaluate(() => window.__store.update('lodging', 'l1', { confirmation: 'THEIRS' }));
    await dlg.getByLabel('Address').fill('2 Low St');
    await dlg.getByRole('button', { name: 'Save' }).click();
    const card = page.locator('.card', { hasText: 'Test Inn' });
    await card.getByText('THEIRS').waitFor();
    await card.getByText('2 Low St').waitFor();
    await page.context().close();
  });

  test('concurrent edit: places and todos', async () => {
    const page = await demoPage({ places: [{ id: 'p1', name: 'Tower', type: 'sight', notes: 'old' }], todos: [{ id: 't1', text: 'Buy adapters' }] });
    await tab(page, 'Places');
    await page.locator('.card', { hasText: 'Tower' }).click();
    let dlg = page.getByRole('dialog');
    await dlg.getByLabel('Name', { exact: true }).waitFor();
    await page.evaluate(() => window.__store.update('places', 'p1', { notes: 'their note' }));
    await dlg.getByLabel('Name', { exact: true }).fill('Tower of London');
    await dlg.getByRole('button', { name: 'Save' }).click();
    const card = page.locator('.card', { hasText: 'Tower of London' });
    await card.getByText('their note').waitFor();
    await tab(page, 'To-do');
    await page.getByText('Buy adapters').click();
    dlg = page.getByRole('dialog');
    await dlg.getByLabel('Due date').waitFor();
    await page.evaluate(() => window.__store.update('todos', 't1', { text: 'Buy UK adapters' }));
    await dlg.getByLabel('Due date').fill('2027-05-01');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.locator('.todo', { hasText: 'Buy UK adapters' }).getByText('due 2027-05-01').waitFor();
    await page.context().close();
  });

  test('concurrent edit: settings only saves changed fields', async () => {
    const page = await demoPage();
    await tab(page, 'Settings');
    await page.getByLabel('Trip name').waitFor();
    await page.evaluate(() => window.__store.saveSettings({ start: '2027-06-01' }));
    await page.getByLabel('Trip name').fill('Britain 2027');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Saved').waitFor();
    const s = await page.evaluate(() => window.__store.data.settings);
    assert.equal(s.name, 'Britain 2027');
    assert.equal(s.start, '2027-06-01');
    assert.equal(s.travelers.length, 5);
    await page.context().close();
  });

  test('identity: no travelers does not trap', async () => {
    const page = await newPage();
    await page.addInitScript(() => { window.__seed = { settings: { name: 'Empty', travelers: [] } }; });
    await page.goto(base + '#demo');
    await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
    await tab(page, 'Settings');
    await page.getByRole('button', { name: 'Change who I am' }).click();
    const dlg = page.getByRole('dialog', { name: 'Who are you?' });
    await dlg.getByText("Add your group's names in Settings first").waitFor();
    await page.keyboard.press('Escape');
    await dlg.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Change who I am' }).click();
    await dlg.getByRole('button', { name: 'Go to Settings' }).click();
    await page.getByRole('heading', { level: 1, name: 'Settings' }).waitFor();
    // after names are saved, the app prompts for identity
    await page.getByLabel('Traveler 1 name').fill('Sam');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('dialog', { name: 'Who are you?' }).getByRole('button', { name: 'Sam' }).click();
    assert.equal(await page.evaluate(() => localStorage.getItem('tripName:demo')), 'Sam');
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('links: http(s) is a tappable link, other text is plain', async () => {
    const page = await demoPage({ places: [{ id: 'p1', name: 'A', link: 'https://example.com/a' }, { id: 'p2', name: 'B', link: 'javascript:alert(1)' }] });
    await tab(page, 'Places');
    const a = page.locator('.card', { hasText: 'A' }).locator('a');
    assert.equal(await a.getAttribute('href'), 'https://example.com/a');
    assert.equal(await a.getAttribute('target'), '_blank');
    assert.equal(await a.getAttribute('rel'), 'noopener');
    assert.equal(await page.locator('.card', { hasText: 'javascript:alert(1)' }).locator('a').count(), 0);
    await page.context().close();
  });

  test('today: tonight card has Directions and Copy; arrival entry shows next day', async () => {
    const seed = { ...TRIP, flights: [{ id: 'f9', number: 'BA286', fromName: 'SFO', toName: 'LHR', departDate: '2027-06-01', arriveDate: '2027-06-02', arriveTime: '11:05' }] };
    const page = await tripPage(seed, '2027-06-02T10:00:00');
    const card = page.locator('.tonight');
    const href = await card.getByRole('link', { name: 'Directions' }).getAttribute('href');
    assert.ok(href.startsWith('https://www.google.com/maps/dir/?api=1&destination=51.5,'));
    await card.getByRole('button', { name: 'Copy confirmation' }).waitFor();
    const arrive = page.locator('.timeline li', { hasText: 'Arrive BA286' });
    await arrive.getByText('SFO → LHR').waitFor();
    assert.equal(await arrive.locator('.tl-time').textContent(), '11:05');
    await page.context().close();
  });

  test('database errors: banner for listener errors, toast for failed writes', async () => {
    const page = await demoPage();
    await tab(page, 'Settings');
    await page.evaluate(() => window.__backend._emitError({ type: 'write', error: { code: 'permission-denied' } }));
    await page.getByText("Couldn't save that change: permission-denied").waitFor();
    assert.equal(await page.locator('#banner').isVisible(), false);
    await page.evaluate(() => window.__backend._emitError({ type: 'listen', error: { code: 'permission-denied' } }));
    await page.getByText("Can't reach the trip database. Check the database rules step in the README.").waitFor();
    await page.context().close();
  });

  test('visibilitychange re-renders the current view', async () => {
    const page = await tripPage(TRIP, '2027-06-02T10:00:00');
    await page.getByText('Tonight').waitFor();
    await page.evaluate(() => { document.querySelector('#view h1').dataset.old = '1'; });
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForFunction(() => !document.querySelector('#view h1').dataset.old);
    await page.context().close();
  });
});

describe('weather on Today', () => {
  // A fake Open-Meteo answer, timed to match the frozen clock (10:15 on 3 June 2027)
  const hours = Array.from({ length: 48 }, (_, i) => `2027-06-0${3 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`);
  const FORECAST = {
    current: { time: '2027-06-03T10:15', temperature_2m: 17.6, weather_code: 2, is_day: 1, wind_speed_10m: 12 },
    hourly: { time: hours, temperature_2m: hours.map((_, i) => 10 + (i % 24) / 2), weather_code: hours.map(() => 61), precipitation_probability: hours.map(() => 60) },
    daily: { time: ['2027-06-03', '2027-06-04'], temperature_2m_max: [21.4, 19], temperature_2m_min: [11.2, 10], precipitation_probability_max: [70, 40], weather_code: [61, 3] },
  };

  // The real services allow other sites to read their answers; the fakes must say so too
  const CORS = { 'access-control-allow-origin': '*' };

  // names: which town-name service answers — 'osm' (main), 'bdc' (backup) or 'none'
  async function weatherPage({ allowLocation, forecast = true, size, names = 'osm' } = {}) {
    const page = await newPage({
      locale: 'en-GB',
      ...(size ? { viewport: size } : {}),
      ...(allowLocation ? { permissions: ['geolocation'], geolocation: { latitude: 51.381, longitude: -2.359 } } : {}),
    });
    const ctx = page.context();
    page.forecastCalls = 0;
    await ctx.route(/tile\.openstreetmap\.org|nominatim\.openstreetmap\.org\/search/, (r) => r.abort());
    await ctx.route(/nominatim\.openstreetmap\.org\/reverse/, (r) => (names === 'osm'
      ? r.fulfill({ json: { address: { city: 'Bath', county: 'Somerset', state: 'England', country: 'United Kingdom' } }, headers: CORS })
      : r.abort()));
    await ctx.route(/api\.bigdatacloud\.net/, (r) => (names === 'bdc'
      ? r.fulfill({ json: { city: 'Bath', locality: 'Bath', principalSubdivision: 'England' }, headers: CORS })
      : r.abort()));
    await ctx.route(/api\.open-meteo\.com/, (r) => { page.forecastCalls++; return forecast ? r.fulfill({ json: FORECAST, headers: CORS }) : r.abort(); });
    await page.clock.setFixedTime(new Date('2027-06-03T10:15:00'));
    await page.addInitScript((s) => { localStorage.setItem('tripName:demo', 'Traveler 1'); window.__seed = s; }, TRIP);
    await page.goto(base + '#demo');
    return page;
  }

  test('asks before using location, then shows the local forecast', async () => {
    const page = await weatherPage();
    const card = page.locator('.weather');
    await card.getByRole('button', { name: 'Show my local weather' }).waitFor();
    assert.equal(page.forecastCalls, 0, 'no lookup before the person asks');
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 51.381, longitude: -2.359 });
    await card.getByRole('button', { name: 'Show my local weather' }).click();
    await card.getByText('18°C').waitFor();
    await card.getByText('Partly cloudy').waitFor();
    await card.getByText('High 21°C · Low 11°C').waitFor();
    await card.getByText('Chance of rain 70%').waitFor();
    await card.getByText('📍 Bath, England').waitFor();
    assert.equal(await card.locator('.wx-hours li').count(), 8);
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('loads straight away when location was already allowed; °F toggle sticks', async () => {
    const page = await weatherPage({ allowLocation: true });
    const card = page.locator('.weather');
    await card.getByText('18°C').waitFor();
    await card.getByRole('button', { name: 'Switch to °F' }).click();
    await card.getByText('64°F').waitFor();
    await page.reload();
    await page.locator('.weather').getByText('64°F').waitFor();
    await page.context().close();
  });

  test('without signal it keeps showing the last forecast, marked as older', async () => {
    const page = await weatherPage({ allowLocation: true });
    await page.locator('.weather').getByText('18°C').waitFor();
    await page.context().unroute(/api\.open-meteo\.com/);
    await page.context().route(/api\.open-meteo\.com/, (r) => r.abort());
    await page.clock.setFixedTime(new Date('2027-06-03T11:30:00')); // > 30 min later: wants a refresh
    await page.reload();
    const card = page.locator('.weather');
    await card.getByText(/No signal: showing the forecast from/).waitFor();
    await card.getByText('18°C').waitFor();
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('a failed first lookup shows a friendly message, not a broken card', async () => {
    const page = await weatherPage({ allowLocation: true, forecast: false });
    const card = page.locator('.weather');
    await card.getByText(/Couldn’t get the forecast/).waitFor();
    await card.getByRole('button', { name: 'Try again' }).waitFor();
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  test('the pin names the place even when the main lookup service is down', async () => {
    const page = await weatherPage({ allowLocation: true, names: 'bdc' });
    await page.locator('.weather').getByText('📍 Bath, England').waitFor();
    await page.context().close();
  });

  test('with no lookup service at all, the pin shows coordinates instead of "Your location"', async () => {
    const page = await weatherPage({ allowLocation: true, names: 'none' });
    const card = page.locator('.weather');
    await card.getByText('📍 51.38°N, 2.36°W').waitFor();
    assert.equal(await card.getByText('Your location').count(), 0);
    await page.context().close();
  });

  test('fits without sideways scrolling on phone, tablet and laptop', async () => {
    for (const size of [{ width: 360, height: 740 }, { width: 820, height: 1180 }, { width: 1280, height: 800 }]) {
      const page = await weatherPage({ allowLocation: true, size });
      await page.locator('.weather').getByText('18°C').waitFor();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 0, `page scrolls sideways by ${overflow}px at ${size.width}px`);
      const box = await page.locator('.weather').boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= size.width, `card fits at ${size.width}px`);
      // The place name must be shown in full, never cut off with "…"
      const where = page.locator('.wx-where');
      await where.getByText('Bath, England').waitFor();
      const clipped = await where.evaluate((n) => n.scrollWidth > n.clientWidth);
      assert.equal(clipped, false, `place name cut off at ${size.width}px`);
      await page.context().close();
    }
  });
});

describe('bookings tab order', () => {
  test('Lodging is first and open by default, then Flights, then Car', async () => {
    const page = await newPage();
    await page.addInitScript(() => localStorage.setItem('tripName:demo', 'Traveler 1'));
    await page.goto(base + '#demo');
    await page.getByRole('link', { name: 'Bookings' }).first().click();
    await page.getByRole('heading', { level: 1, name: 'Bookings' }).waitFor();
    const labels = await page.locator('.subtabs button').allTextContents();
    assert.deepEqual(labels, ['Lodging', 'Flights', 'Car']);
    assert.equal(await page.getByRole('button', { name: 'Lodging' }).getAttribute('aria-pressed'), 'true');
    await page.context().close();
  });
});
