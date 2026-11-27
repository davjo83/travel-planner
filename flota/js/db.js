// Almacenamiento local (IndexedDB). Todo queda guardado en el propio celular.
const DB_NAME = 'control-flota';
const DB_VERSION = 1;
const STORES = ['vehiculos', 'conductores', 'liquidaciones', 'ajustes'];

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, mode, fn) {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(store, mode);
        const s = t.objectStore(store);
        let result;
        Promise.resolve(fn(s)).then((r) => (result = r));
        t.oncomplete = () => resolve(result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      })
  );
}

function reqP(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export const db = {
  all(store) {
    return open().then(
      (d) =>
        new Promise((resolve, reject) => {
          const r = d.transaction(store).objectStore(store).getAll();
          r.onsuccess = () => resolve(r.result || []);
          r.onerror = () => reject(r.error);
        })
    );
  },
  get(store, id) {
    return open().then(
      (d) =>
        new Promise((resolve, reject) => {
          const r = d.transaction(store).objectStore(store).get(id);
          r.onsuccess = () => resolve(r.result || null);
          r.onerror = () => reject(r.error);
        })
    );
  },
  put(store, obj) {
    return tx(store, 'readwrite', (s) => reqP(s.put(obj))).then(() => obj);
  },
  del(store, id) {
    return tx(store, 'readwrite', (s) => reqP(s.delete(id)));
  },
  clear(store) {
    return tx(store, 'readwrite', (s) => reqP(s.clear()));
  },
  async exportAll() {
    const out = { app: 'control-flota', version: 1, exportado: new Date().toISOString() };
    for (const s of STORES) out[s] = await this.all(s);
    return out;
  },
  async importAll(data) {
    if (!data || data.app !== 'control-flota') throw new Error('El archivo no es un respaldo de Control de Flota.');
    for (const s of STORES) {
      await this.clear(s);
      for (const item of data[s] || []) await this.put(s, item);
    }
  },
};

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
