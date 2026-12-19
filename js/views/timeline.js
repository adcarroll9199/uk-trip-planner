import { el } from '../ui.js';
import { icon } from '../icons.js';
import { entryParts } from '../entries.js';

// Guidebook timeline: time, coloured icon dot, serif title with a sub-line.
export function timeline(entries) {
  return el('ol', { class: 'timeline' }, entries.map((e) => {
    const p = entryParts(e);
    return el('li', { class: 'tl cat-' + p.cat },
      el('time', { class: 'tl-time', text: p.time }),
      el('span', { class: 'tl-dot' }, icon(p.cat, 18)),
      el('div', { class: 'tl-body' },
        el('b', { class: 'tl-title' }, p.mustSee ? el('span', { class: 'star', text: '\u2605 ' }) : null, p.title),
        p.sub ? el('small', { class: 'tl-sub', text: p.sub }) : null));
  }));
}
