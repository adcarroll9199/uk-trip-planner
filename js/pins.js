// Pure: gather every item that has a usable location into map pins.
const num = (v) => typeof v === 'number' && Number.isFinite(v);
export const hasLoc = (loc) => !!loc && typeof loc === 'object' && num(loc.lat) && num(loc.lng);

export const directionsUrl = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;

export function allPins(data) {
  const d = data || {};
  const out = [];
  const add = (coll, item, field, type, title, day, mustSee = false) => {
    const loc = item[field];
    if (!hasLoc(loc)) return;
    out.push({
      id: `${coll}:${item.id}:${field}`, coll, itemId: item.id, type, mustSee: !!mustSee,
      lat: loc.lat, lng: loc.lng, title: title || '(unnamed)', day: day || null, link: item.link || '',
    });
  };
  for (const p of d.places || []) add('places', p, 'loc', p.type || 'other', p.name, p.day, p.mustSee);
  for (const l of d.lodging || []) add('lodging', l, 'loc', 'lodging', l.name, l.checkIn);
  for (const c of d.cars || []) {
    add('cars', c, 'pickupLoc', 'car', 'Pick up: ' + (c.pickupName || c.company || 'car'), c.pickupDate);
    add('cars', c, 'returnLoc', 'car', 'Return: ' + (c.returnName || c.company || 'car'), c.returnDate);
  }
  for (const f of d.flights || []) {
    add('flights', f, 'fromLoc', 'airport', f.fromName || 'Departure airport', f.departDate);
    add('flights', f, 'toLoc', 'airport', f.toName || 'Arrival airport', f.arriveDate);
  }
  return out;
}
