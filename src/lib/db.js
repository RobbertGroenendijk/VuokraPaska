// Complaints are stored in the browser's IndexedDB, which can hold photos, videos and audio as Blobs.
// This is the demo storage. Swap these four functions for a backend (e.g. Supabase) to share reports between users.
const DB_NAME = 'vuokrapaska';
const STORE = 'complaints';

let dbPromise;
function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Saving was cancelled. Your browser may be out of storage space.'));
  });
}

export const listComplaints = () => run('readonly', (s) => s.getAll());
export const saveComplaint = (c) => run('readwrite', (s) => s.put(c));
export const deleteComplaint = (id) => run('readwrite', (s) => s.delete(id));
