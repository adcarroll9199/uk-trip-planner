import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newTripCode, parseTripCode, tripDays, lodgingForNight,
  itemsForDay, todayMode, sortTodos, localISODate,
} from '../js/logic.js';

test('newTripCode is 24 chars of [a-z0-9] and varies', () => {
  const c = newTripCode();
  assert.equal(c.length, 24);
  assert.match(c, /^[a-z0-9]{24}$/);
  assert.notEqual(c, newTripCode());
});

test('parseTripCode', () => {
  assert.equal(parseTripCode('#demo'), 'demo');
  assert.equal(parseTripCode('#short'), null);
  assert.equal(parseTripCode(''), null);
  assert.equal(parseTripCode(undefined), null);
  const c = 'abcdefghij0123456789xy';
  assert.equal(parseTripCode('#' + c), c);
  assert.equal(parseTripCode('#ABCDEFGHIJ0123456789XY'), null);
});

test('tripDays', () => {
  assert.deepEqual(tripDays('2027-06-01', '2027-06-03'), ['2027-06-01', '2027-06-02', '2027-06-03']);
  assert.deepEqual(tripDays('2027-06-01', '2027-06-01'), ['2027-06-01']);
  assert.deepEqual(tripDays('', '2027-06-03'), []);
  assert.deepEqual(tripDays('2027-06-01'), []);
  assert.deepEqual(tripDays('2027-06-03', '2027-06-01'), []);
  assert.equal(tripDays('2027-03-27', '2027-03-29').length, 3); // DST
  assert.equal(tripDays('2027-12-30', '2028-01-02').length, 4);
});

test('lodgingForNight', () => {
  const stay = { id: 'a', checkIn: '2027-06-01', checkOut: '2027-06-03' };
  assert.equal(lodgingForNight([stay], '2027-06-02'), stay);
  assert.equal(lodgingForNight([stay], '2027-06-01'), stay);
  assert.equal(lodgingForNight([stay], '2027-06-03'), null);
  assert.equal(lodgingForNight([stay], '2027-05-31'), null);
  assert.equal(lodgingForNight(undefined, '2027-06-02'), null);
});

test('itemsForDay', () => {
  const data = {
    flights: [{ id: 'f', departDate: '2027-06-03', departTime: '09:00' }],
    lodging: [
      { id: 'l1', checkIn: '2027-06-01', checkInTime: '15:00', checkOut: '2027-06-03', checkOutTime: '11:00' },
      { id: 'l2', checkIn: '2027-06-03', checkOut: '2027-06-05' },
    ],
    cars: [
      { id: 'c', pickupDate: '2027-06-01', pickupTime: '10:00', returnDate: '2027-06-03', returnTime: '17:00' },
    ],
    places: [
      { id: 'p1', day: '2027-06-03', time: null },
      { id: 'p2', day: '2027-06-03', time: '13:00' },
      { id: 'p3', day: null },
      { id: 'p4' },
      { id: 'p5', day: '2027-06-04' },
    ],
  };
  const r = itemsForDay(data, '2027-06-03');
  assert.deepEqual(r.map(e => e.kind + ':' + e.item.id), [
    'flight:f', 'lodging-out:l1', 'place:p2', 'car-return:c', 'lodging-in:l2', 'place:p1',
  ]);
  assert.deepEqual(r.map(e => e.time), ['09:00', '11:00', '13:00', '17:00', null, null]);
  assert.ok(!r.some(e => e.item.id === 'p3' || e.item.id === 'p4'));
  assert.deepEqual(itemsForDay({}, '2027-06-03'), []);
  const d1 = itemsForDay(data, '2027-06-01');
  assert.deepEqual(d1.map(e => e.kind), ['car-pickup', 'lodging-in']);
});

test('todayMode', () => {
  const s = { start: '2027-06-10', end: '2027-06-15' };
  assert.deepEqual(todayMode(s, '2027-06-05'), { mode: 'before', daysUntil: 5 });
  assert.deepEqual(todayMode(s, '2027-06-10'), { mode: 'during', date: '2027-06-10' });
  assert.deepEqual(todayMode(s, '2027-06-15'), { mode: 'during', date: '2027-06-15' });
  assert.deepEqual(todayMode(s, '2027-06-16'), { mode: 'after' });
  assert.deepEqual(todayMode({}, '2027-06-16'), { mode: 'unset' });
  assert.deepEqual(todayMode(undefined, '2027-06-16'), { mode: 'unset' });
  assert.deepEqual(todayMode({ start: '2027-06-10' }, '2027-06-10'), { mode: 'during', date: '2027-06-10' });
  assert.deepEqual(todayMode({ start: '2027-06-10' }, '2027-06-11'), { mode: 'after' });
});

test('sortTodos', () => {
  const todos = [
    { text: 'z done', done: true, due: '2027-01-01' },
    { text: 'b nodate', done: false },
    { text: 'a nodate', done: false },
    { text: 'late', done: false, due: '2027-03-01' },
    { text: 'early', done: false, due: '2027-02-01' },
  ];
  const copy = todos.slice();
  assert.deepEqual(sortTodos(todos).map(t => t.text), ['early', 'late', 'a nodate', 'b nodate', 'z done']);
  assert.deepEqual(todos, copy);
});

test('localISODate uses local fields', () => {
  assert.equal(localISODate(new Date(2027, 5, 3, 23, 59)), '2027-06-03');
  assert.equal(localISODate(new Date(2027, 0, 9)), '2027-01-09');
});

import { allPins } from '../js/pins.js';

test('allPins gathers pins and skips items without a location', () => {
  const data = {
    places: [
      { id: 'p1', name: 'Tower', type: 'sight', mustSee: true, day: '2027-06-02', loc: { lat: 51.5, lng: -0.07 } },
      { id: 'p2', name: 'No loc', loc: '' },
      { id: 'p3', name: 'Bad', loc: { lat: 'x', lng: 1 } },
      { id: 'p4', name: 'Typeless', loc: { lat: 52, lng: -1 } },
    ],
    lodging: [{ id: 'l1', name: 'Inn', checkIn: '2027-06-01', loc: { lat: 51, lng: 0 } }, { id: 'l2', name: 'Nowhere' }],
    cars: [{ id: 'c1', company: 'Hertz', pickupDate: '2027-06-01', returnDate: '2027-06-05', pickupLoc: { lat: 1, lng: 2 }, returnLoc: { lat: 3, lng: 4 } }],
    flights: [{ id: 'f1', number: 'BA1', fromLoc: { lat: 5, lng: 6 }, toLoc: null, departDate: '2027-06-01', arriveDate: '2027-06-02' }],
  };
  const pins = allPins(data);
  assert.equal(pins.length, 6);
  assert.equal(new Set(pins.map((p) => p.id)).size, 6);
  const tower = pins.find((p) => p.title === 'Tower');
  assert.deepEqual([tower.type, tower.mustSee, tower.day, tower.coll, tower.itemId], ['sight', true, '2027-06-02', 'places', 'p1']);
  assert.equal(pins.find((p) => p.title === 'Typeless').type, 'other');
  assert.equal(pins.find((p) => p.title === 'Typeless').day, null);
  assert.equal(pins.find((p) => p.coll === 'lodging').type, 'lodging');
  assert.deepEqual(pins.filter((p) => p.type === 'car').map((p) => p.day), ['2027-06-01', '2027-06-05']);
  assert.deepEqual(pins.filter((p) => p.type === 'airport').map((p) => p.day), ['2027-06-01']);
  assert.deepEqual(allPins({}), []);
});

test('itemsForDay: flight with a later arrive date adds an arrival entry', () => {
  const f = { id: 'f', number: 'BA286', departDate: '2027-06-01', departTime: '18:00', arriveDate: '2027-06-02', arriveTime: '11:05' };
  const d1 = itemsForDay({ flights: [f] }, '2027-06-01');
  assert.deepEqual(d1.map((e) => e.kind), ['flight']);
  const d2 = itemsForDay({ flights: [f] }, '2027-06-02');
  assert.deepEqual(d2.map((e) => [e.kind, e.time]), [['flight-arrive', '11:05']]);
  const same = { id: 'g', departDate: '2027-06-01', arriveDate: '2027-06-01' };
  assert.equal(itemsForDay({ flights: [same] }, '2027-06-01').length, 1);
});

test('entryLabel: arrival', async () => {
  const { entryLabel } = await import('../js/entries.js');
  const item = { number: 'BA286', fromName: 'SFO', toName: 'LHR' };
  assert.equal(entryLabel({ kind: 'flight-arrive', time: '11:05', item }), 'Arrive: BA286 SFO→LHR 11:05');
});

test('fmtLongDay and entryParts', async () => {
  const { fmtLongDay, entryParts } = await import('../js/entries.js');
  assert.equal(fmtLongDay('2027-06-03'), 'Thursday 3 June');
  const f = { number: 'BA286', fromName: 'SFO', toName: 'LHR' };
  assert.deepEqual(entryParts({ kind: 'flight', time: '16:45', item: f }), { time: '16:45', title: 'Flight BA286', sub: 'SFO \u2192 LHR', cat: 'flight', mustSee: false });
  assert.deepEqual(entryParts({ kind: 'flight-arrive', time: null, item: f }), { time: '', title: 'Arrive BA286', sub: 'SFO \u2192 LHR', cat: 'flight', mustSee: false });
  const l = { name: 'Inn' };
  assert.deepEqual(entryParts({ kind: 'lodging-in', time: '15:00', item: l }), { time: '15:00', title: 'Inn', sub: 'Check in', cat: 'lodging', mustSee: false });
  assert.equal(entryParts({ kind: 'lodging-out', time: null, item: l }).sub, 'Check out');
  const c = { company: 'Hertz' };
  assert.deepEqual(entryParts({ kind: 'car-pickup', time: null, item: c }), { time: '', title: 'Hertz', sub: 'Pick up car', cat: 'car', mustSee: false });
  assert.equal(entryParts({ kind: 'car-return', time: null, item: c }).sub, 'Return car');
  assert.deepEqual(entryParts({ kind: 'place', time: null, item: { name: 'Baths', type: 'sight', mustSee: true } }), { time: '', title: 'Baths', sub: 'Sight', cat: 'sight', mustSee: true });
  assert.equal(entryParts({ kind: 'place', time: null, item: { name: 'X' } }).cat, 'other');
});
