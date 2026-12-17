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
