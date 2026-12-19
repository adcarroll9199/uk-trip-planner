import { PIN_TYPES } from './schema.js';

// Readable labels for itemsForDay entries and day headings.
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${DOW[dt.getUTCDay()]} ${d} ${MON[m - 1]}`;
}

export function entryLabel({ kind, time, item }) {
  const t = time ? ' ' + time : '';
  switch (kind) {
    case 'flight': {
      const route = item.fromName || item.toName ? ` ${item.fromName || '?'}→${item.toName || '?'}` : '';
      return `Flight ${item.number || item.airline || ''}`.trimEnd() + route + t;
    }
    case 'flight-arrive': {
      const route = item.fromName || item.toName ? ` ${item.fromName || '?'}→${item.toName || '?'}` : '';
      return `Arrive: ${item.number || item.airline || 'flight'}` + route + t;
    }
    case 'lodging-in': return `Check in: ${item.name || 'lodging'}${t}`;
    case 'lodging-out': return `Check out: ${item.name || 'lodging'}${t}`;
    case 'car-pickup': return `Pick up car: ${item.company || 'rental car'}${t}`;
    case 'car-return': return `Return car: ${item.company || 'rental car'}${t}`;
    default: return `${item.mustSee ? '★ ' : ''}${item.name || '(unnamed)'}${t}`;
  }
}

const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// 'Wednesday 3 June' for the guidebook day heading.
export function fmtLongDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${DOW_LONG[dt.getUTCDay()]} ${d} ${MON_LONG[m - 1]}`;
}

const CATS = ['sight', 'food', 'lodging', 'flight', 'car', 'other'];
const route = (item) => (item.fromName || item.toName ? `${item.fromName || '?'} \u2192 ${item.toName || '?'}` : '');

// Split an itemsForDay entry into the pieces the timeline shows. Same information as entryLabel.
export function entryParts({ kind, time, item }) {
  const t = time || '';
  switch (kind) {
    case 'flight':
      return { time: t, title: `Flight ${item.number || item.airline || ''}`.trimEnd(), sub: route(item), cat: 'flight', mustSee: false };
    case 'flight-arrive':
      return { time: t, title: `Arrive ${item.number || item.airline || 'flight'}`, sub: route(item), cat: 'flight', mustSee: false };
    case 'lodging-in':
      return { time: t, title: item.name || 'Lodging', sub: 'Check in', cat: 'lodging', mustSee: false };
    case 'lodging-out':
      return { time: t, title: item.name || 'Lodging', sub: 'Check out', cat: 'lodging', mustSee: false };
    case 'car-pickup':
      return { time: t, title: item.company || 'Rental car', sub: 'Pick up car', cat: 'car', mustSee: false };
    case 'car-return':
      return { time: t, title: item.company || 'Rental car', sub: 'Return car', cat: 'car', mustSee: false };
    default: {
      const type = item.type === 'airport' ? 'flight' : item.type;
      const found = PIN_TYPES.find(([k]) => k === item.type);
      return {
        time: t, title: item.name || '(unnamed)', sub: found ? found[1] : '',
        cat: CATS.includes(type) ? type : 'other', mustSee: !!item.mustSee,
      };
    }
  }
}
