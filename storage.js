/* ============================================================
   SIGEC — Camada de armazenamento
   Usa IndexedDB para dados e anexos (documentos digitalizados).
   Expõe window.SIGEC_STORAGE
   ============================================================ */
(function (global) {
  'use strict';

  const DB_NAME = 'sigec_db';
  const DB_VERSION = 1;
  const STORES = ['falecidos', 'sepulturas', 'sepultamentos', 'documentos', 'anexos', 'log'];

  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('falecidos')) {
          const s = db.createObjectStore('falecidos', { keyPath: 'id' });
          s.createIndex('nome', 'nome', { unique: false });
        }
        if (!db.objectStoreNames.contains('sepulturas')) {
          const s = db.createObjectStore('sepulturas', { keyPath: 'id' });
          s.createIndex('quadra', 'quadra', { unique: false });
        }
        if (!db.objectStoreNames.contains('sepultamentos')) {
          const s = db.createObjectStore('sepultamentos', { keyPath: 'id' });
          s.createIndex('data', 'data', { unique: false });
          s.createIndex('falecidoId', 'falecidoId', { unique: false });
        }
        if (!db.objectStoreNames.contains('documentos')) {
          const s = db.createObjectStore('documentos', { keyPath: 'id' });
          s.createIndex('falecidoId', 'falecidoId', { unique: false });
          s.createIndex('tipo', 'tipo', { unique: false });
        }
        if (!db.objectStoreNames.contains('anexos')) {
          db.createObjectStore('anexos', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('log')) {
          const s = db.createObjectStore('log', { keyPath: 'id', autoIncrement: true });
          s.createIndex('ts', 'ts', { unique: false });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function tx(store, mode) {
    const db = await open();
    return db.transaction(store, mode).objectStore(store);
  }

  function wrap(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function put(store, record) {
    const s = await tx(store, 'readwrite');
    await wrap(s.put(record));
    return record;
  }

  async function get(store, id) {
    const s = await tx(store, 'readonly');
    return wrap(s.get(id));
  }

  async function all(store) {
    const s = await tx(store, 'readonly');
    return wrap(s.getAll());
  }

  async function del(store, id) {
    const s = await tx(store, 'readwrite');
    await wrap(s.delete(id));
  }

  async function clear(store) {
    const s = await tx(store, 'readwrite');
    await wrap(s.clear());
  }

  /* ---------- Trilha de auditoria ---------- */
  async function log(action, entity, detail) {
    const s = await tx('log', 'readwrite');
    await wrap(s.add({
      ts: new Date().toISOString(),
      action: action,
      entity: entity || '',
      detail: detail || ''
    }));
  }

  async function readLog(limit) {
    const entries = await all('log');
    entries.sort((a, b) => (b.ts || '').localeCompare(a.ts || ''));
    return limit ? entries.slice(0, limit) : entries;
  }

  /* ---------- Backup / restauração ---------- */
  async function exportAll() {
    const dump = {
      app: 'SIGEC',
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      counts: {},
      data: {}
    };
    for (const store of STORES) {
      const rows = await all(store);
      dump.data[store] = rows;
      dump.counts[store] = rows.length;
    }
    return dump;
  }

  async function importAll(dump, mode) {
    if (!dump || dump.app !== 'SIGEC' || !dump.data) {
      throw new Error('Arquivo não é um backup válido do SIGEC.');
    }
    if (mode === 'replace') {
      for (const store of STORES) await clear(store);
    }
    const report = {};
    for (const store of STORES) {
      const rows = dump.data[store] || [];
      let n = 0;
      for (const row of rows) {
        if (store === 'log' && row.id !== undefined) delete row.id;
        await put(store, row);
        n++;
      }
      report[store] = n;
    }
    return report;
  }

  async function wipe() {
    for (const store of STORES) await clear(store);
  }

  async function usage() {
    if (navigator.storage && navigator.storage.estimate) {
      try {
        const est = await navigator.storage.estimate();
        return { usage: est.usage || 0, quota: est.quota || 0 };
      } catch (e) { /* ignora */ }
    }
    return { usage: 0, quota: 0 };
  }

  function uid(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + rand;
  }

  global.SIGEC_STORAGE = {
    open, put, get, all, del, clear,
    log, readLog,
    exportAll, importAll, wipe, usage,
    uid, STORES
  };
})(window);
