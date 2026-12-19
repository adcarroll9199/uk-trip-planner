import { el, copyText, linkOrText } from '../ui.js';
import { icon } from '../icons.js';
import { editItem } from '../edit.js';

const KIND = { lodging: 'lodging', flights: 'flight', cars: 'car' };
const TABS = [['lodging', 'Lodging'], ['flights', 'Flights'], ['cars', 'Car']];
let current = 'lodging'; // Lodging opens first

const sortKey = {
  flights: (x) => (x.departDate || '9999') + ' ' + (x.departTime || ''),
  lodging: (x) => (x.checkIn || '9999') + ' ' + (x.checkInTime || ''),
  cars: (x) => (x.pickupDate || '9999') + ' ' + (x.pickupTime || ''),
};

const join = (...p) => p.filter(Boolean).join(' ');
const when = (d, t) => join(d, t);

const describe = {
  flights: (x) => ({
    title: join(x.airline, x.number) + (x.fromName || x.toName ? ` ${x.fromName || '?'} → ${x.toName || '?'}` : '') || 'Flight',
    lines: [
      (x.departDate || x.departTime) && 'Departs ' + when(x.departDate, x.departTime),
      (x.arriveDate || x.arriveTime) && 'Arrives ' + when(x.arriveDate, x.arriveTime),
      (x.travelers || []).length && 'Travelers: ' + x.travelers.join(', '),
    ],
  }),
  lodging: (x) => ({
    title: x.name || 'Lodging',
    lines: [
      x.address,
      (x.checkIn || x.checkInTime) && 'Check-in ' + when(x.checkIn, x.checkInTime),
      (x.checkOut || x.checkOutTime) && 'Check-out ' + when(x.checkOut, x.checkOutTime),
    ],
  }),
  cars: (x) => ({
    title: x.company || 'Rental car',
    lines: [
      (x.pickupDate || x.pickupTime || x.pickupName) && 'Pick-up ' + join(when(x.pickupDate, x.pickupTime), x.pickupName && '· ' + x.pickupName),
      (x.returnDate || x.returnTime || x.returnName) && 'Return ' + join(when(x.returnDate, x.returnTime), x.returnName && '· ' + x.returnName),
    ],
  }),
};

export function render(root, store, ctx) {
  const rerender = () => { root.replaceChildren(); render(root, store, ctx); };
  const items = [...(store.data[current] || [])].sort((a, b) => sortKey[current](a).localeCompare(sortKey[current](b)));
  const label = TABS.find((t) => t[0] === current)[1];

  root.append(
    el('h1', { text: 'Bookings' }),
    el('div', { class: 'subtabs' }, TABS.map(([k, l]) => el('button', {
      type: 'button', class: k === current ? 'active' : '', 'aria-pressed': k === current ? 'true' : 'false',
      text: l, onclick: () => { current = k; rerender(); },
    }))),
    el('div', { class: 'actions' }, el('button', { type: 'button', class: 'primary', text: 'Add', 'aria-label': 'Add', onclick: () => editItem(store, current, null) })),
  );

  if (!items.length) {
    root.append(el('p', { class: 'muted', text: `No ${label.toLowerCase()} bookings yet. Tap Add to create one.` }));
    return;
  }
  const list = el('div', { class: 'cards' });
  for (const x of items) {
    const d = describe[current](x);
    const card = el('article', { class: 'card', tabindex: 0, role: 'button', 'aria-label': 'Edit ' + d.title, onclick: () => editItem(store, current, x) },
      el('h3', {}, el('span', { class: 'kind' }, icon(KIND[current], 18)), d.title),
      d.lines.filter(Boolean).map((l) => el('div', { class: 'line', text: l })),
    );
    card.addEventListener('keydown', (e) => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); card.click(); } });
    if (x.confirmation) {
      card.append(el('div', { class: 'line conf' },
        el('span', { text: 'Confirmation: ' }), el('strong', { text: x.confirmation }),
        el('button', { type: 'button', class: 'small', text: 'Copy', 'aria-label': 'Copy confirmation', onclick: (e) => { e.stopPropagation(); copyText(x.confirmation); } }),
      ));
    }
    if (x.link) card.append(linkOrText(x.link, { class: 'line link' }));
    if (x.editedBy) card.append(el('div', { class: 'edited muted', text: 'edited by ' + x.editedBy }));
    list.append(card);
  }
  root.append(list);
}
