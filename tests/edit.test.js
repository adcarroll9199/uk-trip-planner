import test from 'node:test';
import assert from 'node:assert/strict';
import { diffPatch } from '../js/edit.js';

test('diffPatch: only changed keys', () => {
  const init = { name: 'A', notes: 'n', loc: { lat: 1, lng: 2 }, travelers: ['x'], mustSee: true };
  const same = { name: 'A', notes: 'n', loc: { lat: 1, lng: 2 }, travelers: ['x'], mustSee: true };
  assert.deepEqual(diffPatch(init, same), {});
  assert.deepEqual(diffPatch(init, { ...same, name: 'B' }), { name: 'B' });
});

test('diffPatch: cleared fields are "", cleared checkbox is false', () => {
  const init = { name: 'A', notes: 'n', loc: { lat: 1, lng: 2 }, travelers: ['x'], mustSee: true };
  assert.deepEqual(diffPatch(init, { name: 'A', notes: '', loc: null, travelers: [], mustSee: false }),
    { notes: '', loc: '', travelers: '', mustSee: false });
});

test('diffPatch: untouched unset fields are not sent', () => {
  assert.deepEqual(diffPatch({ name: 'A' }, { name: 'A', notes: '', cost: null, done: false, travelers: [], loc: null }), {});
  assert.deepEqual(diffPatch({ name: 'A' }, { name: 'A', cost: 5, done: true, loc: { lat: 1, lng: 2 } }),
    { cost: 5, done: true, loc: { lat: 1, lng: 2 } });
});
