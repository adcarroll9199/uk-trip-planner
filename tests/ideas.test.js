import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDEAS } from '../js/ideas.js';

test('every idea has an https info link', () => {
  assert.equal(IDEAS.length, 33);
  for (const i of IDEAS) {
    assert.match(i.link || '', /^https:\/\/[a-z0-9.-]+\.[a-z]+\//i, i.name);
    assert.doesNotThrow(() => new URL(i.link), i.name);
  }
});

test('idea links are unique', () => {
  const links = IDEAS.map((i) => i.link);
  assert.equal(new Set(links).size, links.length);
});
