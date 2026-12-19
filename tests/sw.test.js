import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const shellFiles = (sw.match(/SHELL_FILES = \[([\s\S]*?)\];/) || [])[1] || '';

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
}

test('every js/**/*.js file is precached in SHELL_FILES', () => {
  const files = walk(path.join(root, 'js')).filter((f) => f.endsWith('.js')).map((f) => path.relative(root, f).split(path.sep).join('/'));
  assert.ok(files.length > 10);
  for (const f of files) assert.ok(shellFiles.includes(`'${f}'`), `${f} missing from SHELL_FILES`);
});

test('shell cache version is v4 or later', () => {
  assert.match(sw, /const SHELL = 'trip-shell-v([4-9]|\d\d+)'/);
});

test('every vendor/fonts/*.woff2 is precached in SHELL_FILES', () => {
  const fonts = fs.readdirSync(path.join(root, 'vendor/fonts')).filter((f) => f.endsWith('.woff2'));
  assert.ok(fonts.length >= 5);
  for (const f of fonts) assert.ok(shellFiles.includes(`'vendor/fonts/${f}'`), `${f} missing from SHELL_FILES`);
});
