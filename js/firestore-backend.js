// Firestore backend. Import this module dynamically only when firebaseConfig is set.
// createFirestoreBackend is async (SDK is loaded via dynamic import): it returns a
// Promise that resolves to a backend object with the same API as the memory backend.
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

// Firestore rejects undefined field values.
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

export async function createFirestoreBackend(firebaseConfig, tripCode) {
  const { initializeApp } = await import(SDK + 'firebase-app.js');
  const fs = await import(SDK + 'firebase-firestore.js');
  const { initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
    collection, doc, onSnapshot, updateDoc, deleteDoc, setDoc } = fs;

  const app = initializeApp(firebaseConfig);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const tripRef = doc(db, 'trips', tripCode);
  const collRef = (c) => collection(db, 'trips', tripCode, c);

  return {
    watch(c, cb) {
      return onSnapshot(collRef(c), { includeMetadataChanges: true },
        (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
        (err) => console.error('watch ' + c, err));
    },
    watchSettings(cb) {
      return onSnapshot(tripRef, { includeMetadataChanges: true },
        (snap) => cb(snap.exists() ? snap.data() : {}),
        (err) => console.error('watch settings', err));
    },
    // Writes must not await the server ack (it never arrives offline); the local
    // cache updates immediately and snapshots reflect it.
    async add(c, obj) {
      const ref = doc(collRef(c));
      setDoc(ref, clean(obj)).catch((e) => console.error('add ' + c, e));
      return ref.id;
    },
    async update(c, id, patch) {
      updateDoc(doc(db, 'trips', tripCode, c, id), clean(patch)).catch((e) => console.error('update ' + c, e));
    },
    async remove(c, id) {
      deleteDoc(doc(db, 'trips', tripCode, c, id)).catch((e) => console.error('remove ' + c, e));
    },
    async saveSettings(patch) {
      setDoc(tripRef, clean(patch), { merge: true }).catch((e) => console.error('saveSettings', e));
    },
    onStatus(cb) {
      const report = () => cb(navigator.onLine ? 'online' : 'offline');
      window.addEventListener('online', report);
      window.addEventListener('offline', report);
      report();
      return () => {
        window.removeEventListener('online', report);
        window.removeEventListener('offline', report);
      };
    },
  };
}
