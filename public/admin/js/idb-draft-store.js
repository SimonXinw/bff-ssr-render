/**
 * 模板工作室：IndexedDB 草稿存储（纯浏览器 API，不依赖 CDN）
 * 与 studio-app.js 同目录，由 studio.html 以 ES Module 引用。
 */
const DB_NAME = "bff-ssr-template-studio";
const STORE_NAME = "drafts";
const DB_VERSION = 1;

let dbPromise = null;

const getDb = () => {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
      req.onupgradeneeded = () => {
        const db = req.result;

        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
    });
  }

  return dbPromise;
};

export const get = async (key) => {
  const db = await getDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const r = store.get(key);

    r.onerror = () => reject(r.error);
    r.onsuccess = () => resolve(r.result);
  });
};

export const set = async (key, value) => {
  const db = await getDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.objectStore(STORE_NAME).put(value, key);
  });
};

export const del = async (key) => {
  const db = await getDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.objectStore(STORE_NAME).delete(key);
  });
};
