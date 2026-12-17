import { el } from '../ui.js';
import { tripDays, itemsForDay, lodgingForNight } from '../logic.js';
import { entryLabel, fmtDay } from '../entries.js';

export function render(root, store, ctx) {
  const data = store.data;
  const days = tripDays(data.settings.start, data.settings.end);
  root.append(el('h1', { text: 'Itinerary' }));
  if (!days.length) {
    root.append(el('p', { class: 'muted', text: 'Set your trip dates to see a day-by-day plan.' }),
      el('button', { type: 'button', class: 'primary', text: 'Set trip dates', onclick: () => ctx.go('settings') }));
  }
  for (const date of days) {
    const entries = itemsForDay(data, date);
    const stay = lodgingForNight(data.lodging, date);
    const sec = el('section', { class: 'day' }, el('h2', { text: fmtDay(date) }));
    const list = el('ul', { class: 'entries' }, entries.map((e) => el('li', { class: 'entry ' + e.kind, text: entryLabel(e) })));
    if (entries.length) sec.append(list);
    else if (!stay) sec.append(el('p', { class: 'muted', text: 'Nothing planned.' }));
    if (stay) sec.append(el('p', { class: 'stay muted', text: 'Staying at ' + (stay.name || 'lodging') }));
    root.append(sec);
  }
  const loose = (data.places || []).filter((p) => !p.day);
  const un = el('section', { class: 'unscheduled' }, el('h2', { text: 'Unscheduled' }));
  if (loose.length) un.append(el('ul', { class: 'entries' }, loose.map((p) => el('li', { class: 'entry place', text: entryLabel({ kind: 'place', time: p.time, item: p }) }))));
  else un.append(el('p', { class: 'muted', text: 'No unscheduled places.' }));
  root.append(un);
}
