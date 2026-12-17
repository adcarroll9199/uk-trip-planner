// Small DOM helpers. All user text goes through textContent / value, never innerHTML.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value' || k === 'checked' || k === 'selected' || k === 'disabled') node[k] = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

export function toast(msg) {
  const host = document.getElementById('toasts') || document.body;
  const t = el('div', { class: 'toast', role: 'status', text: msg });
  host.append(t);
  setTimeout(() => t.remove(), 2500);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Could not copy'); }
}

// A tappable link for http(s) URLs (new tab, noopener); anything else is shown as plain text.
export function linkOrText(url, props = {}) {
  const u = String(url || '').trim();
  if (/^https?:\/\//i.test(u)) return el('a', { ...props, href: u, target: '_blank', rel: 'noopener', text: u, onclick: (e) => e.stopPropagation() });
  return el('span', { ...props, text: u });
}

// Field types a later task can extend (e.g. 'location' from geocode.js).
export const fieldRenderers = {};

function renderField(f, value, ctx) {
  const id = 'f_' + f.key;
  if (fieldRenderers[f.type]) return fieldRenderers[f.type](f, value, ctx);
  if (f.type === 'location') {
    const lat = el('input', { type: 'number', step: 'any', id, 'aria-label': f.label + ' latitude', value: value?.lat ?? '' });
    const lng = el('input', { type: 'number', step: 'any', 'aria-label': f.label + ' longitude', value: value?.lng ?? '' });
    return { node: el('div', { class: 'row' }, lat, lng), get: () => (lat.value !== '' && lng.value !== '' ? { lat: +lat.value, lng: +lng.value } : null) };
  }
  if (f.type === 'travelers') {
    const names = ctx.travelers || [];
    const boxes = names.map((n) => el('input', { type: 'checkbox', value: n, checked: (value || []).includes(n) }));
    const node = el('div', { class: 'checks' }, names.map((n, i) => el('label', { class: 'check' }, boxes[i], n)));
    return { node, get: () => boxes.filter((b) => b.checked).map((b) => b.value) };
  }
  if (f.type === 'checkbox') {
    const input = el('input', { type: 'checkbox', id, checked: !!value });
    return { node: input, get: () => input.checked, inline: true };
  }
  if (f.type === 'select') {
    const input = el('select', { id }, (f.options || []).map((o) => {
      const [v, l] = Array.isArray(o) ? o : [o, o];
      return el('option', { value: v, selected: v === value, text: l });
    }));
    return { node: input, get: () => input.value };
  }
  if (f.type === 'textarea') {
    const input = el('textarea', { id, rows: 3 });
    input.value = value ?? '';
    return { node: input, get: () => input.value };
  }
  const input = el('input', { id, type: f.type || 'text' });
  input.value = value ?? '';
  return { node: input, get: () => (f.type === 'number' ? (input.value === '' ? null : +input.value) : input.value) };
}

// Modal form in a <dialog> appended to body (outside any view root, so re-renders don't destroy it).
export function openForm({ title, fields, values = {}, onSave, onDelete, ctx = {} }) {
  const dlg = el('dialog', { class: 'form-dialog', 'aria-label': title });
  const form = el('form', { method: 'dialog' });
  const rendered = fields.map((f) => ({ f, r: renderField(f, values[f.key], ctx) }));
  form.append(el('h2', { text: title }));
  for (const { f, r } of rendered) {
    form.append(el('label', { class: r.inline ? 'field inline' : 'field', for: 'f_' + f.key }, el('span', { text: f.label }), r.node));
  }
  const close = () => { dlg.close(); dlg.remove(); };
  const actions = el('div', { class: 'actions' });
  if (onDelete) {
    actions.append(el('button', { type: 'button', class: 'danger', text: 'Delete', onclick: async () => {
      if (!confirm('Delete this item?')) return;
      await onDelete(); close();
    } }));
  }
  actions.append(
    el('button', { type: 'button', text: 'Cancel', onclick: close }),
    el('button', { type: 'submit', class: 'primary', text: 'Save' }),
  );
  form.append(actions);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = {};
    for (const { f, r } of rendered) out[f.key] = r.get();
    await onSave(out);
    close();
  });
  dlg.append(form);
  dlg.addEventListener('cancel', () => setTimeout(() => dlg.remove(), 0));
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}
