// Field definitions for openForm, per collection.
export const PIN_TYPES = [
  ['sight', 'Sight'], ['food', 'Food'], ['lodging', 'Lodging'],
  ['airport', 'Airport'], ['car', 'Car'], ['other', 'Other'],
];

const f = (key, label, type = 'text', extra = {}) => ({ key, label, type, ...extra });

export const FIELDS = {
  flights: [
    f('airline', 'Airline'), f('number', 'Flight number'),
    f('fromName', 'From'), f('fromLoc', 'From location', 'location'),
    f('toName', 'To'), f('toLoc', 'To location', 'location'),
    f('departDate', 'Depart date', 'date'), f('departTime', 'Depart time', 'time'),
    f('arriveDate', 'Arrive date', 'date'), f('arriveTime', 'Arrive time', 'time'),
    f('confirmation', 'Confirmation'), f('travelers', 'Travelers', 'travelers'),
    f('notes', 'Notes', 'textarea'),
  ],
  lodging: [
    f('name', 'Name'), f('address', 'Address'), f('loc', 'Location', 'location'),
    f('checkIn', 'Check-in date', 'date'), f('checkInTime', 'Check-in time', 'time'),
    f('checkOut', 'Check-out date', 'date'), f('checkOutTime', 'Check-out time', 'time'),
    f('confirmation', 'Confirmation'), f('cost', 'Cost', 'number'), f('link', 'Link', 'url'),
    f('notes', 'Notes', 'textarea'),
  ],
  cars: [
    f('company', 'Company'),
    f('pickupName', 'Pick-up place'), f('pickupLoc', 'Pick-up location', 'location'),
    f('pickupDate', 'Pick-up date', 'date'), f('pickupTime', 'Pick-up time', 'time'),
    f('returnName', 'Return place'), f('returnLoc', 'Return location', 'location'),
    f('returnDate', 'Return date', 'date'), f('returnTime', 'Return time', 'time'),
    f('confirmation', 'Confirmation'), f('notes', 'Notes', 'textarea'),
  ],
  places: [
    f('name', 'Name'), f('type', 'Type', 'select', { options: PIN_TYPES }),
    f('loc', 'Location', 'location'), f('mustSee', 'Must see', 'checkbox'),
    f('day', 'Day', 'date'), f('time', 'Time', 'time'), f('link', 'Link', 'url'),
    f('notes', 'Notes', 'textarea'),
  ],
  todos: [
    f('text', 'To-do'),
    f('assignee', 'Assignee', 'select', { options: [] }), // options filled from settings.travelers at open time
    f('due', 'Due date', 'date'), f('done', 'Done', 'checkbox'),
  ],
};

// Drop empty strings / null / undefined (Firestore rejects undefined). Keeps false and 0.
export function clean(values) {
  const out = {};
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v) && !v.length) continue;
    out[k] = v;
  }
  return out;
}
