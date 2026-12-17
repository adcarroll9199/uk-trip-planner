// Store: one interface over a backend (memory or Firestore).
export const COLLECTIONS = ['flights', 'lodging', 'cars', 'places', 'todos'];

let counter = 0;
const genId = () => 'm' + Date.now().toString(36) + (counter++).toString(36);

export function createMemoryBackend(seed = {}) {
  const colls = {};
  for (const c of COLLECTIONS) {
    colls[c] = new Map();
    for (const item of seed[c] || []) {
      const id = item.id || genId();
      colls[c].set(id, { ...item, id });
    }
  }
  let settings = { ...(seed.settings || {}) };
  const errorCbs = new Set();
  const watchers = { settings: new Set() };
  for (const c of COLLECTIONS) watchers[c] = new Set();
  const list = (c) => [...colls[c].values()].map((o) => ({ ...o }));
  const fire = (c) => { for (const cb of [...watchers[c]]) cb(list(c)); };
  const fireSettings = () => { for (const cb of [...watchers.settings]) cb({ ...settings }); };
  const need = (c) => { if (!colls[c]) throw new Error('Unknown collection: ' + c); };

  return {
    watch(c, cb) {
      need(c);
      watchers[c].add(cb);
      cb(list(c));
      return () => watchers[c].delete(cb);
    },
    watchSettings(cb) {
      watchers.settings.add(cb);
      cb({ ...settings });
      return () => watchers.settings.delete(cb);
    },
    async add(c, obj) {
      need(c);
      const id = genId();
      colls[c].set(id, { ...obj, id });
      fire(c);
      return id;
    },
    async update(c, id, patch) {
      need(c);
      const cur = colls[c].get(id);
      if (!cur) return;
      colls[c].set(id, { ...cur, ...patch, id });
      fire(c);
    },
    async remove(c, id) {
      need(c);
      colls[c].delete(id);
      fire(c);
    },
    async saveSettings(patch) {
      settings = { ...settings, ...patch };
      fireSettings();
    },
    onStatus(cb) { cb('online'); return () => {}; },
    onError(cb) { errorCbs.add(cb); return () => errorCbs.delete(cb); },
    _emitError(e) { for (const cb of [...errorCbs]) cb(e); }, // test hook (demo mode)
  };
}

// Short, human-readable reason for a database error.
export function shortReason(err) {
  const s = String((err && (err.code || err.message)) || err || 'unknown error').replace(/^firestore\//, '');
  return s.length > 80 ? s.slice(0, 77) + '...' : s;
}

export function createStore(backend, getUserName) {
  const data = { flights: [], lodging: [], cars: [], places: [], todos: [], settings: {} };
  const subs = new Set();
  const notify = () => { for (const fn of [...subs]) fn(data); };
  const stamp = (o) => ({ ...o, editedBy: getUserName(), editedAt: Date.now() });

  for (const c of COLLECTIONS) {
    backend.watch(c, (items) => { data[c] = items; notify(); });
  }
  backend.watchSettings((s) => { data.settings = s || {}; notify(); });

  return {
    data,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    watch: backend.watch.bind(backend),
    watchSettings: backend.watchSettings.bind(backend),
    onStatus: backend.onStatus.bind(backend),
    // cb({ type: 'listen' | 'write', error }) for database errors.
    onError: (cb) => (backend.onError ? backend.onError(cb) : () => {}),
    add: (c, obj) => backend.add(c, stamp(obj)),
    update: (c, id, patch) => backend.update(c, id, stamp(patch)),
    remove: (c, id) => backend.remove(c, id),
    saveSettings: (patch) => backend.saveSettings(stamp(patch)),
  };
}
