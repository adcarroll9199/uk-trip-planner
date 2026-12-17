import { openForm } from './ui.js';
import { FIELDS, clean } from './schema.js';

const SINGULAR = { places: 'place', flights: 'flight', lodging: 'lodging', cars: 'car' };

// Open the add/edit form for any bookable/place collection. `defaults` prefill a new item.
export function editItem(store, coll, item, defaults = {}) {
  const label = SINGULAR[coll] || 'item';
  openForm({
    title: (item ? 'Edit ' : 'Add ') + label,
    fields: FIELDS[coll],
    values: item ? { ...item } : { ...defaults },
    ctx: { travelers: store.data.settings.travelers || [] },
    onSave: async (v) => {
      const data = clean(v);
      if (coll === 'places') data.mustSee = !!v.mustSee;
      if (item) {
        for (const k of Object.keys(item)) if (k in v && !(k in data)) data[k] = '';
        await store.update(coll, item.id, data);
      } else await store.add(coll, data);
    },
    onDelete: item ? () => store.remove(coll, item.id) : null,
  });
}
