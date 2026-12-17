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
    await page.getByText('Firebase not set up yet. See README').waitFor();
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

  test('ideas: Add Stonehenge appears in My Places', async () => {
    const page = await demoPage();
    await tab(page, 'Places');
    await page.getByRole('button', { name: 'Ideas' }).click();
    await page.locator('.card', { hasText: 'Stonehenge' }).getByRole('button', { name: 'Add' }).click();
    await page.locator('.card', { hasText: 'Stonehenge' }).getByRole('button', { name: 'Added' }).waitFor();
    await page.getByRole('button', { name: 'My Places' }).click();
    await page.locator('.card', { hasText: 'Stonehenge' }).waitFor();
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
