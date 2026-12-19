import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

function block(src, open) {
  const i = src.indexOf(open);
  assert.ok(i >= 0, `${open} not found`);
  let depth = 0;
  for (let j = src.indexOf('{', i); j < src.length; j++) {
    if (src[j] === '{') depth++;
    if (src[j] === '}' && --depth === 0) return src.slice(src.indexOf('{', i) + 1, j);
  }
  throw new Error('unbalanced');
}
function vars(body) {
  const out = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
const light = vars(block(css, ':root'));
const dark = { ...light, ...vars(block(block(css, '@media (prefers-color-scheme: dark)'), ':root')) };

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
}
function ratio(a, b) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

for (const [mode, t] of [['light', light], ['dark', dark]]) {
  test(`${mode}: text tokens have >= 4.5:1 contrast on --bg and --card`, () => {
    for (const k of ['--fg', '--muted', '--label', '--link', '--accent']) {
      for (const bg of ['--bg', '--card']) {
        assert.match(t[k], /^#[0-9a-f]{6}$/i, `${k} must be a 6-digit hex`);
        assert.ok(ratio(t[k], t[bg]) >= 4.5, `${mode} ${k} ${t[k]} on ${bg} ${t[bg]} = ${ratio(t[k], t[bg]).toFixed(2)}`);
      }
    }
  });
  test(`${mode}: --accent-fg on --accent has >= 4.5:1 contrast`, () => {
    assert.ok(ratio(t['--accent-fg'], t['--accent']) >= 4.5, `${t['--accent-fg']} on ${t['--accent']}`);
  });
}

test('light palette uses the approved heritage values', () => {
  assert.equal(light['--bg'], '#f6f1e7');
  assert.equal(light['--card'], '#fffdf8');
  assert.equal(light['--fg'], '#2b2622');
  assert.equal(light['--accent'], '#1f4d3a');
  assert.equal(light['--label'], '#7a2632');
  assert.equal(light['--border'], '#e3d9c6');
});

test('every @font-face has font-display: swap and a woff2 in vendor/fonts', () => {
  const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]);
  assert.ok(faces.length >= 5);
  for (const f of faces) {
    assert.match(f, /font-display:\s*swap/);
    const url = /url\(["']?(vendor\/fonts\/[^"')]+\.woff2)["']?\)/.exec(f);
    assert.ok(url, 'font-face needs a vendor/fonts woff2 url');
    assert.ok(fs.existsSync(path.join(root, url[1])), `${url[1]} missing`);
  }
});

test('--serif and --sans stacks end in generic families', () => {
  assert.match(light['--serif'], /,\s*serif$/);
  assert.match(light['--sans'], /,\s*sans-serif$/);
});

test('OFL licence text ships with the fonts', () => {
  assert.match(fs.readFileSync(path.join(root, 'vendor/fonts/OFL.txt'), 'utf8'), /SIL OPEN FONT LICENSE/i);
});

test('timeline dots: sights use accent, food uses label, star uses label', async () => {
  const fs = await import('node:fs');
  const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.cat-sight \.tl-dot \{[^}]*background: var\(--accent\)/);
  assert.match(css, /\.cat-food \.tl-dot \{[^}]*background: var\(--label\)/);
  assert.match(css, /\.tl-title \.star \{ color: var\(--label\)/);
});
