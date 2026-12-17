import { openForm } from './ui.js';
import { FIELDS, clean } from './schema.js';

const SINGULAR = { places: 'place', flights: 'flight', lodging: 'lodging', cars: 'car', todos: 'to-do' };

// Empty-ish values (unset, null, '', []) and false all compare equal to "nothing".
const norm = (v) => (v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length) ? '' : v);
const same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));

// Keys of `values` (form output) that differ from `initial`. A cleared field becomes '',
// a cleared checkbox stays false. Only these go to the database, so two people editing
// different fields of the same item don't overwrite each other.
export function diffPatch(initial, values) {
  const patch = {};
  for (const [k, v] of Object.entries(values)) {
    if (same(initial ? initial[k] : undefined, v)) continue;
    patch[k] = typeof v === 'boolean' ? v : (norm(v) === '' ? '' : v);
  }
  return patch;
}

// Open the add/edit form for any collection. `defaults` prefill a new item.
// opts: { fields, ctx } override the schema fields / form context (e.g. to-do assignee options).
export function editItem(store, coll, item, defaults = {}, opts = {}) {
  const label = SINGULAR[coll] || 'item';
  const initial = item ? { ...item } : { ...defaults };
  openForm({
    title: (item ? 'Edit ' : 'Add ') + label,
    fields: opts.fields || FIELDS[coll],
    values: initial,
    ctx: opts.ctx || { travelers: store.data.settings.travelers || [] },
    onSave: async (v) => {
      if (item) {
        const patch = diffPatch(initial, v);
        if (Object.keys(patch).length) await store.update(coll, item.id, patch);
      } else {
        const data = clean(v);
        for (const [k, val] of Object.entries(v)) if (typeof val === 'boolean') data[k] = val;
        await store.add(coll, data);
      }
    },
    onDelete: item ? () => store.remove(coll, item.id) : null,
  });
}
