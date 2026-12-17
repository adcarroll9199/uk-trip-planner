// Firestore backend. Import this module dynamically only when firebaseConfig is set.
// createFirestoreBackend is async (SDK is loaded via dynamic import): it returns a
// Promise that resolves to a backend object with the same API as the memory backend.
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

export async function createFirestoreBackend(firebaseConfig, tripCode) {
  const { initializeApp } = await import(SDK + 'firebase-app.js');
  const fs = await import(SDK + 'firebase-firestore.js');
  const { initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
    collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, setDoc } = fs;

  const app = initializeApp(firebaseConfig);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const tripRef = doc(db, 'trips', tripCode);
  const collRef = (c) => collection(db, 'trips', tripCode, c);

  return {
    watch(c, cb) {
      return onSnapshot(collRef(c), { includeMetadataChanges: true },
        (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        (err) => console.error('watch ' + c, err));
    },
    watchSettings(cb) {
      return onSnapshot(tripRef, { includeMetadataChanges: true },
        (snap) => cb(snap.exists() ? snap.data() : {}),
        (err) => console.error('watch settings', err));
    },
    async add(c, obj) {
      const ref = await addDoc(collRef(c), obj);
      return ref.id;
    },
    async update(c, id, patch) {
      await updateDoc(doc(db, 'trips', tripCode, c, id), patch);
    },
    async remove(c, id) {
      await deleteDoc(doc(db, 'trips', tripCode, c, id));
    },
    async saveSettings(patch) {
      await setDoc(tripRef, patch, { merge: true });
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
