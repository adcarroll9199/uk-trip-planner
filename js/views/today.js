import { el, copyText, linkOrText } from '../ui.js';
import { todayMode, localISODate, itemsForDay, lodgingForNight, sortTodos } from '../logic.js';
import { entryLabel, fmtDay } from '../entries.js';
import { allPins, hasLoc, directionsUrl } from '../pins.js';
import { mountMap } from './map.js';
import { weatherCard } from './weather-card.js';

let mini = null;

function openTodos(root, store, ctx) {
  const todos = sortTodos(store.data.todos).filter((t) => !t.done);
  root.append(el('h2', { text: 'To-do' }));
  if (!todos.length) root.append(el('p', { class: 'muted', text: 'Nothing left to do.' }));
  else root.append(el('ul', { class: 'entries' }, todos.map((t) => el('li', { text: t.text + (t.due ? ' (due ' + t.due + ')' : '') }))));
  root.append(el('button', { type: 'button', text: 'Open to-do list', onclick: () => ctx.go('todo') }));
}

export function render(root, store, ctx) {
  if (mini) { mini.destroy(); mini = null; }
  const data = store.data;
  const m = todayMode(data.settings, localISODate(new Date()));
  root.append(el('h1', { text: 'Today' }));
  // Forecast for where you are; falls back to tonight's hotel when location is off
  root.append(weatherCard(() => lodgingForNight(data.lodging, localISODate(new Date()))));

  if (m.mode === 'unset') {
    root.append(el('p', { text: 'Set your trip dates to unlock the countdown and daily view.' }),
      el('button', { type: 'button', class: 'primary', text: 'Set trip dates', onclick: () => ctx.go('settings') }));
  } else if (m.mode === 'before') {
    root.append(el('p', { class: 'countdown', text: `${m.daysUntil} ${m.daysUntil === 1 ? 'day' : 'days'} to go` }));
    openTodos(root, store, ctx);
  } else if (m.mode === 'after') {
    root.append(el('p', { class: 'countdown', text: 'Trip complete' }), el('p', { class: 'muted', text: 'Hope it was a great one.' }));
  } else {
    const date = m.date;
    const tonight = lodgingForNight(data.lodging, date);
    root.append(el('h2', { text: fmtDay(date) }));
    root.append(el('h2', { text: 'Tonight' }));
    if (tonight) {
      root.append(el('article', { class: 'card tonight' },
        el('h3', { text: tonight.name || 'Lodging' }),
        tonight.address ? el('div', { class: 'line', text: tonight.address }) : null,
        tonight.checkInTime ? el('div', { class: 'line', text: 'Check-in ' + tonight.checkInTime }) : null,
        tonight.confirmation ? el('div', { class: 'line conf' },
          el('span', { text: 'Confirmation: ' }), el('strong', { text: tonight.confirmation }),
          el('button', { type: 'button', class: 'small', text: 'Copy', 'aria-label': 'Copy confirmation', onclick: () => copyText(tonight.confirmation) })) : null,
        tonight.link ? linkOrText(tonight.link, { class: 'line link' }) : null,
        hasLoc(tonight.loc) ? el('div', { class: 'pop-actions' }, el('a', { class: 'button-link', href: directionsUrl(tonight.loc), target: '_blank', rel: 'noopener', text: 'Directions' })) : null,
      ));
    } else root.append(el('p', { class: 'muted', text: 'No lodging booked for tonight' }));

    const entries = itemsForDay(data, date);
    root.append(el('h2', { text: 'Today\u2019s plan' }));
    if (entries.length) root.append(el('ul', { class: 'entries' }, entries.map((e) => el('li', { class: 'entry ' + e.kind, text: entryLabel(e) }))));
    else root.append(el('p', { class: 'muted', text: 'Nothing planned for today.' }));

    const pins = allPins(data).filter((p) => p.day === date || (tonight && p.coll === 'lodging' && p.itemId === tonight.id));
    if (pins.length && window.L) {
      const div = el('div', { class: 'map-host mini', 'aria-label': 'Map of today' });
      root.append(div);
      mini = mountMap(div, pins, { interactive: false });
      setTimeout(() => mini && mini.map.invalidateSize(), 0);
    }
    root.append(el('div', { class: 'actions' },
      el('button', { type: 'button', text: 'Full map', onclick: () => ctx.go('map') }),
      el('button', { type: 'button', text: 'Itinerary', onclick: () => ctx.go('itinerary') }),
      el('button', { type: 'button', text: 'To-do', onclick: () => ctx.go('todo') })));
  }
}
