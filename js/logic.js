// Pure trip logic: no DOM, no network. Dates are 'YYYY-MM-DD', times 'HH:MM'.

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function newTripCode() {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  let out = '';
  // 256 % 36 != 0; reject values >= 252 to avoid modulo bias.
  for (let i = 0; i < bytes.length; i++) {
    let b = bytes[i];
    while (b >= 252) {
      const r = new Uint8Array(1);
      globalThis.crypto.getRandomValues(r);
      b = r[0];
    }
    out += ALPHABET[b % 36];
  }
  return out;
}

export function parseTripCode(hash) {
  if (typeof hash !== 'string') return null;
  const code = hash.startsWith('#') ? hash.slice(1) : hash;
  if (code === 'demo') return 'demo';
  return /^[a-z0-9]{20,}$/.test(code) ? code : null;
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function toUTC(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

const DAY_MS = 86400000;

export function tripDays(start, end) {
  if (!ISO_RE.test(start || '') || !ISO_RE.test(end || '')) return [];
  const s = toUTC(start);
  const e = toUTC(end);
  if (e < s) return [];
  const days = [];
  for (let t = s; t <= e; t += DAY_MS) days.push(fromUTC(t));
  return days;
}

export function lodgingForNight(lodging, date) {
  for (const l of lodging || []) {
    if (l.checkIn && l.checkOut && l.checkIn <= date && date < l.checkOut) return l;
  }
  return null;
}

export function itemsForDay(data, date) {
  const d = data || {};
  const out = [];
  const add = (kind, time, item) => out.push({ kind, time: time || null, item });
  for (const f of d.flights || []) {
    if (f.departDate === date) add('flight', f.departTime, f);
    if (f.arriveDate && f.arriveDate !== f.departDate && f.arriveDate === date) add('flight-arrive', f.arriveTime, f);
  }
  for (const l of d.lodging || []) {
    if (l.checkIn === date) add('lodging-in', l.checkInTime, l);
    if (l.checkOut === date) add('lodging-out', l.checkOutTime, l);
  }
  for (const c of d.cars || []) {
    if (c.pickupDate === date) add('car-pickup', c.pickupTime, c);
    if (c.returnDate === date) add('car-return', c.returnTime, c);
  }
  for (const p of d.places || []) if (p.day && p.day === date) add('place', p.time, p);
  // Array.prototype.sort is stable; nulls last.
  return out.sort((a, b) => {
    if (a.time === b.time) return 0;
    if (a.time === null) return 1;
    if (b.time === null) return -1;
    return a.time < b.time ? -1 : 1;
  });
}

export function todayMode(settings, todayISO) {
  const start = settings && settings.start;
  if (!start) return { mode: 'unset' };
  const end = settings.end || start;
  if (todayISO < start) {
    return { mode: 'before', daysUntil: Math.round((toUTC(start) - toUTC(todayISO)) / DAY_MS) };
  }
  if (todayISO > end) return { mode: 'after' };
  return { mode: 'during', date: todayISO };
}

export function sortTodos(todos) {
  return [...(todos || [])].sort((a, b) => {
    if (!!a.done !== !!b.done) return a.done ? 1 : -1;
    const ad = a.due || '';
    const bd = b.due || '';
    if (ad !== bd) {
      if (!ad) return 1;
      if (!bd) return -1;
      return ad < bd ? -1 : 1;
    }
    return String(a.text || '').localeCompare(String(b.text || ''));
  });
}

export function localISODate(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
