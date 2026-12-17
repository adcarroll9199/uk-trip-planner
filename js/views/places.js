import { el, openForm } from '../ui.js';
import { FIELDS, clean } from '../schema.js';
import { IDEAS } from '../ideas.js';

let current = 'mine';

function openPlace(store, p) {
  openForm({
    title: p ? 'Edit place' : 'Add place',
    fields: FIELDS.places,
    values: p ? { ...p } : { type: 'sight' },
    onSave: async (v) => {
      const data = clean(v);
      data.mustSee = !!v.mustSee;
      if (p) {
        for (const k of Object.keys(p)) if (k in v && !(k in data)) data[k] = '';
        await store.update('places', p.id, data);
      } else await store.add('places', data);
    },
    onDelete: p ? () => store.remove('places', p.id) : null,
  });
}

function placeCard(store, p) {
  const when = [p.day, p.time].filter(Boolean).join(' ');
  const card = el('article', { class: 'card', tabindex: 0, role: 'button', 'aria-label': 'Edit ' + (p.name || 'place'), onclick: () => openPlace(store, p) },
    el('h3', {}, p.mustSee ? el('span', { class: 'star', 'aria-label': 'Must see', text: '★ ' }) : null, p.name || '(unnamed)'),
    el('div', { class: 'line muted', text: [p.type, when].filter(Boolean).join(' · ') }),
    p.notes ? el('div', { class: 'line', text: p.notes }) : null,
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

function ideas(root, store) {
  const have = new Set((store.data.places || []).map((p) => String(p.name || '').toLowerCase()));
  const regions = [...new Set(IDEAS.map((i) => i.region))];
  for (const r of regions) {
    root.append(el('h2', { text: r }), el('div', { class: 'cards' }, IDEAS.filter((i) => i.region === r).map((i) => {
      const added = have.has(i.name.toLowerCase());
      return el('article', { class: 'card idea' },
        el('h3', { text: i.name }),
        el('div', { class: 'line', text: i.note }),
        el('div', { class: 'actions' }, el('button', {
          type: 'button', class: added ? '' : 'primary', disabled: added, text: added ? 'Added' : 'Add',
          'aria-label': (added ? 'Added ' : 'Add ') + i.name,
          onclick: () => store.add('places', { name: i.name, type: i.type, loc: { lat: i.lat, lng: i.lng }, notes: i.note, mustSee: true }),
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
