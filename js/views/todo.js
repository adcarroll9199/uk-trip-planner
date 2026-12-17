import { el, openForm } from '../ui.js';
import { FIELDS, clean } from '../schema.js';
import { sortTodos } from '../logic.js';

function edit(store, t) {
  const travelers = (store.data.settings.travelers || []).filter(Boolean);
  const fields = FIELDS.todos.map((f) => (f.key === 'assignee' ? { ...f, options: [['', 'Unassigned'], ...travelers] } : f));
  openForm({
    title: 'Edit to-do', fields, values: t, ctx: { travelers },
    onSave: async (v) => {
      const data = clean(v);
      for (const k of ['assignee', 'due']) if (!(k in data)) data[k] = '';
      data.done = !!v.done;
      await store.update('todos', t.id, data);
    },
    onDelete: () => store.remove('todos', t.id),
  });
}

let refocus = false;

export function render(root, store) {
  const quick = el('input', { type: 'text', id: 'quick-todo', placeholder: 'Add a to-do and press Enter', 'aria-label': 'Quick add to-do' });
  const add = async () => {
    const text = quick.value.trim();
    if (!text) return;
    quick.value = '';
    refocus = true;
    setTimeout(() => { refocus = false; }, 500);
    await store.add('todos', { text, done: false });
    quick.blur(); // lets the deferred re-render run; the new input is refocused below
  };
  quick.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  root.append(el('h1', { text: 'To-do' }), el('div', { class: 'quick' }, quick));
  if (refocus) { refocus = false; setTimeout(() => quick.focus(), 0); }

  const todos = sortTodos(store.data.todos);
  if (!todos.length) {
    root.append(el('p', { class: 'muted', text: 'No to-dos yet. Type one above and press Enter.' }));
    return;
  }
  root.append(el('ul', { class: 'todos' }, todos.map((t) => {
    const cb = el('input', { type: 'checkbox', checked: !!t.done, 'aria-label': 'Done: ' + (t.text || '') });
    cb.addEventListener('change', () => store.update('todos', t.id, { done: cb.checked }));
    const meta = [t.assignee, t.due && 'due ' + t.due].filter(Boolean);
    return el('li', { class: 'todo' + (t.done ? ' done' : '') },
      cb,
      el('button', { type: 'button', class: 'todo-text', text: t.text || '(untitled)', onclick: () => edit(store, t) }),
      meta.length ? el('span', { class: 'meta muted', text: meta.join(' · ') }) : null,
    );
  })));
}
