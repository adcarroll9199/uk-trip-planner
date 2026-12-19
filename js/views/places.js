import { el, linkOrText } from '../ui.js';
import { editItem } from '../edit.js';
import { icon } from '../icons.js';
import { IDEAS } from '../ideas.js';

let current = 'mine';

const openPlace = (store, p) => editItem(store, 'places', p, { type: 'sight' });

function placeCard(store, p) {
  const when = [p.day, p.time].filter(Boolean).join(' ');
  const card = el('article', { class: 'card', tabindex: 0, role: 'button', 'aria-label': 'Edit ' + (p.name || 'place'), onclick: () => openPlace(store, p) },
    el('h3', {}, p.mustSee ? el('span', { class: 'star', 'aria-label': 'Must see', text: '★ ' }) : null, p.name || '(unnamed)'),
    el('div', { class: 'line muted', text: [p.type, when].filter(Boolean).join(' · ') }),
    p.notes ? el('div', { class: 'line notes', text: p.notes }) : null,
    p.link ? linkOrText(p.link, { class: 'line link' }) : null,
    p.editedBy ? el('div', { class: 'edited muted', text: 'edited by ' + p.editedBy }) : null,
  );
  card.addEventListener('keydown', (e) => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); card.click(); } });
  return card;
}

function mine(root, store) {
  const places = store.data.places || [];
  if (!places.length) {
    root.append(el('p', { class: 'muted', text: 'No places yet. Tap Add, or pick some from Ideas.' }));
    return;
  }
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''));
  const dated = places.filter((p) => p.day).sort((a, b) => (a.day + (a.time || '')).localeCompare(b.day + (b.time || '')));
  const undated = places.filter((p) => !p.day).sort(byName);
  const days = [...new Set(dated.map((p) => p.day))];
  for (const d of days) root.append(el('h2', { text: d }), el('div', { class: 'cards' }, dated.filter((p) => p.day === d).map((p) => placeCard(store, p))));
  if (undated.length) root.append(el('h2', { text: 'Not scheduled yet' }), el('div', { class: 'cards' }, undated.map((p) => placeCard(store, p))));
}

// "More info · hrp.org.uk ↗": opens the official page in a new tab.
// Notes saved when an idea is added: the summary, then each highlight as a "• " line.
const TAG_LABEL = { sight: 'History', food: 'Food' };
const tagLabel = (t) => TAG_LABEL[t] || (t ? t[0].toUpperCase() + t.slice(1) : 'Other');

const ideaNotes = (i) => [i.note, ...(i.facts || []).map((f) => '• ' + f)].join('\n');

function moreInfo(i) {
  if (!/^https:\/\//.test(i.link || '')) return null;
  const site = new URL(i.link).hostname.replace(/^www\./, '');
  return el('a', {
    class: 'line more-info', href: i.link, target: '_blank', rel: 'noopener',
    'aria-label': 'More info about ' + i.name + ' (opens ' + site + ')',
  }, 'More info · ' + site + '\u00a0', icon('ext', 14));
}

function ideas(root, store) {
  const have = new Set((store.data.places || []).map((p) => String(p.name || '').toLowerCase()));
  const regions = [...new Set(IDEAS.map((i) => i.region))];
  for (const r of regions) {
    root.append(el('h2', { text: r }), el('div', { class: 'cards' }, IDEAS.filter((i) => i.region === r).map((i) => {
      const added = have.has(i.name.toLowerCase());
      return el('article', { class: 'card idea' },
        el('div', { class: 'tag cat-' + i.type }, icon(i.type, 16), el('span', { text: tagLabel(i.type) })),
        el('h3', { text: i.name }),
        el('p', { class: 'note', text: i.note }),
        // History & culture highlights as a bulleted list
        i.facts?.length ? el('ul', { class: 'highlights', 'aria-label': 'Highlights' }, i.facts.map((f) => el('li', { text: f }))) : null,
        el('div', { class: 'idea-row' }, moreInfo(i), el('button', {
          type: 'button', class: added ? '' : 'primary', disabled: added, text: added ? 'Added' : 'Add',
          'aria-label': (added ? 'Added ' : 'Add ') + i.name,
          onclick: (e) => { e.currentTarget.disabled = true; store.add('places', { name: i.name, type: i.type, loc: { lat: i.lat, lng: i.lng }, notes: ideaNotes(i), link: i.link, mustSee: true }); },
        })));
    })));
  }
}

export function render(root, store) {
  const rerender = () => { root.replaceChildren(); render(root, store); };
  root.append(
    el('h1', { text: 'Places' }),
    el('div', { class: 'subtabs' }, [['mine', 'My Places'], ['ideas', 'Ideas']].map(([k, l]) => el('button', {
      type: 'button', class: k === current ? 'active' : '', 'aria-pressed': k === current ? 'true' : 'false',
      text: l, onclick: () => { current = k; rerender(); },
    }))),
  );
  if (current === 'mine') {
    root.append(el('div', { class: 'actions' }, el('button', { type: 'button', class: 'primary', text: 'Add', 'aria-label': 'Add place', onclick: () => openPlace(store, null) })));
    mine(root, store);
  } else ideas(root, store);
}
