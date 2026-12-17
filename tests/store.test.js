import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, createMemoryBackend } from '../js/store.js';

const mk = (seed) => {
  const store = createStore(createMemoryBackend(seed), () => 'Alex');
  return store;
};

test('initial data empty', () => {
  const s = mk();
  assert.deepEqual(s.data.todos, []);
  assert.deepEqual(s.data.settings, {});
});

test('add stamps editedBy/editedAt and updates data', async () => {
  const s = mk();
  const id = await s.add('todos', { text: 'Book car' });
  assert.ok(id);
  assert.equal(s.data.todos.length, 1);
  assert.equal(s.data.todos[0].editedBy, 'Alex');
  assert.equal(typeof s.data.todos[0].editedAt, 'number');
  assert.equal(s.data.todos[0].id, id);
});

test('update merges', async () => {
  const s = mk();
  const id = await s.add('todos', { text: 'a', done: false });
  await s.update('todos', id, { done: true });
  assert.equal(s.data.todos[0].text, 'a');
  assert.equal(s.data.todos[0].done, true);
  assert.equal(s.data.todos[0].editedBy, 'Alex');
});

test('remove deletes', async () => {
  const s = mk();
  const id = await s.add('todos', { text: 'a' });
  await s.remove('todos', id);
  assert.equal(s.data.todos.length, 0);
});

test('subscribe fires on each change', async () => {
  const s = mk();
  let n = 0;
  s.subscribe(() => n++);
  const id = await s.add('places', { name: 'x' });
  const a = n;
  assert.ok(a >= 1);
  await s.update('places', id, { name: 'y' });
  assert.ok(n > a);
  const b = n;
  await s.remove('places', id);
  assert.ok(n > b);
});

test('seed with and without ids; settings', async () => {
  const s = mk({ settings: { name: 'T' }, flights: [{ id: 'f1', code: 'BA1' }, { code: 'BA2' }] });
  assert.equal(s.data.settings.name, 'T');
  assert.equal(s.data.flights.length, 2);
  assert.equal(s.data.flights[0].id, 'f1');
  assert.ok(s.data.flights[1].id);
  await s.saveSettings({ start: '2027-05-01' });
  assert.equal(s.data.settings.start, '2027-05-01');
  assert.equal(s.data.settings.name, 'T');
});

test('onStatus reports online; empty user name still stamped', async () => {
  const b = createMemoryBackend();
  const seen = [];
  b.onStatus((x) => seen.push(x));
  assert.deepEqual(seen, ['online']);
  const s = createStore(b, () => '');
  await s.add('cars', { co: 'x' });
  assert.equal(s.data.cars[0].editedBy, '');
});

test('unsubscribe stops watch', async () => {
  const b = createMemoryBackend();
  let n = 0;
  const un = b.watch('todos', () => n++);
  const c = n;
  un();
  await b.add('todos', { t: 1 });
  assert.equal(n, c);
});

test('store.onError passes through to the backend', () => {
  let registered = null;
  const backend = {
    ...createMemoryBackend(),
    onError(cb) { registered = cb; return () => { registered = null; }; },
  };
  const s = createStore(backend, () => 'Alex');
  const got = [];
  const off = s.onError((e) => got.push(e));
  registered({ type: 'write', error: new Error('boom') });
  assert.equal(got[0].type, 'write');
  off();
  assert.equal(registered, null);
});

test('store.onError works with a backend lacking onError', () => {
  const b = createMemoryBackend();
  delete b.onError;
  const s = createStore(b, () => 'Alex');
  assert.equal(typeof s.onError(() => {}), 'function');
});

test('shortReason', async () => {
  const { shortReason } = await import('../js/store.js');
  assert.equal(shortReason({ code: 'firestore/permission-denied' }), 'permission-denied');
  assert.equal(shortReason(new Error('x'.repeat(200))).length, 80);
});
