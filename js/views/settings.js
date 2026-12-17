import { el, toast } from '../ui.js';
import { diffPatch } from '../edit.js';

async function copyLink() {
  const link = location.href;
  try {
    await navigator.clipboard.writeText(link);
    toast('Link copied');
  } catch {
    let input = document.getElementById('share-link');
    if (!input) {
      input = el('input', { id: 'share-link', type: 'text', readonly: true, class: 'share-input', 'aria-label': 'Share link' });
      document.getElementById('view').append(el('div', { class: 'share-fallback' }, el('p', { text: 'Copy this link:' }), input));
    }
    input.value = link;
    input.focus(); input.select();
    toast('Select and copy the link');
  }
}

export function render(root, store, ctx) {
  const s = store.data.settings || {};
  const travelers = [0, 1, 2, 3, 4].map((i) => (s.travelers || [])[i] || '');
  const name = el('input', { id: 'set_name', type: 'text', value: s.name || '' });
  const start = el('input', { id: 'set_start', type: 'date', value: s.start || '' });
  const end = el('input', { id: 'set_end', type: 'date', value: s.end || '' });
  const tInputs = travelers.map((t, i) => el('input', { id: 'set_t' + i, type: 'text', 'aria-label': `Traveler ${i + 1} name`, value: t }));

  const form = el('form', { class: 'settings-form' },
    el('label', { class: 'field', for: 'set_name' }, el('span', { text: 'Trip name' }), name),
    el('label', { class: 'field', for: 'set_start' }, el('span', { text: 'Start date' }), start),
    el('label', { class: 'field', for: 'set_end' }, el('span', { text: 'End date' }), end),
    el('h2', { text: 'Travelers' }),
    ...tInputs.map((inp, i) => el('label', { class: 'field', for: inp.id }, el('span', { text: `Traveler ${i + 1}` }), inp)),
    el('button', { type: 'submit', class: 'primary', text: 'Save' }),
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    // Only send what changed, so concurrent editors don't overwrite each other.
    const patch = diffPatch({ name: s.name, start: s.start, end: s.end },
      { name: name.value.trim(), start: start.value, end: end.value });
    if (tInputs.some((i, n) => i.value.trim() !== travelers[n])) {
      patch.travelers = tInputs.map((i, n) => i.value.trim() || `Traveler ${n + 1}`);
    }
    if (Object.keys(patch).length) await store.saveSettings(patch);
    toast('Saved');
  });

  root.append(
    el('h1', { text: 'Settings' }),
    el('p', { class: 'muted', text: ctx.userName ? `You are: ${ctx.userName}` : 'You have not picked who you are yet.' }),
    form,
    el('div', { class: 'actions stack' },
      el('button', { type: 'button', text: 'Copy share link', onclick: copyLink }),
      el('button', { type: 'button', text: 'Change who I am', onclick: () => ctx.askIdentity() }),
    ),
  );
}
