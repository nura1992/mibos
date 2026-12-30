/* ==========================================================================
   MANAB-IBO Offline & PWA Support
   --------------------------------------------------------------------------
   IndexedDB stores ONLY an approved product cache and locally pending
   transaction queue. Never stores payment credentials or auth tokens.
   Locally pending sales are visually distinct from server-confirmed sales.
   ========================================================================== */
(function (global) {
  'use strict';

  const DB = 'manabibo-offline';
  const VER = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = indexedDB.open(DB, VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('products')) db.createObjectStore('products', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('pending_sales')) db.createObjectStore('pending_sales', { keyPath: 'localId' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function tx(storeName, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(storeName, mode);
      const store = t.objectStore(storeName);
      let result;
      try { result = fn(store); } catch (e) { return reject(e); }
      t.oncomplete = () => resolve(result && result.result !== undefined ? result.result : result);
      t.onerror = () => reject(t.error);
    });
  }

  const Offline = {
    online: navigator.onLine,
    listeners: [],
    onChange(fn) { this.listeners.push(fn); },
    emit() { this.listeners.forEach(fn => fn(this.online, this.status())); },

    async init() {
      global.addEventListener('online', () => { this.online = true; this.emit(); global.UI.toast('Connection restored.', 'success'); this.autoSync(); });
      global.addEventListener('offline', () => { this.online = false; this.emit(); global.UI.toast('You are offline. Approved offline POS is available.', 'warning'); });
      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
    },

    async cacheProducts(products) {
      if (!Array.isArray(products)) return;
      await tx('products', 'readwrite', store => products.forEach(p => store.put(p)));
    },
    async getProducts() {
      try { return await tx('products', 'readonly', store => store.getAll()); } catch (_) { return []; }
    },

    /* Only non-sensitive sale payloads: line items, totals, client refs. */
    async queueSale(sale) {
      const record = Object.assign({}, sale, {
        localId: global.UI.uid('LOCAL'),
        localStatus: 'pending_sync',
        createdAt: new Date().toISOString(),
        confirmedByServer: false
      });
      delete record.paymentCredentials;
      delete record.cardNumber;
      delete record.pin;
      await tx('pending_sales', 'readwrite', store => store.put(record));
      this.emit();
      return record;
    },
    async pendingSales() {
      try { return await tx('pending_sales', 'readonly', store => store.getAll()); } catch (_) { return []; }
    },
    async removePending(localId) {
      await tx('pending_sales', 'readwrite', store => store.delete(localId));
      this.emit();
    },
    async status() {
      const pending = await this.pendingSales();
      return { online: this.online, pendingCount: pending.length, failedCount: pending.filter(p => p.syncError).length };
    },

    /* Automatic flush of the pending queue (Phase 9): runs on reconnect,
       after login hydration, and is single-flight. No-op in demo mode and
       when the queue is empty. Sales are removed from the queue only when
       the server confirms them (see sync()). */
    async autoSync() {
      if (this._syncing || !this.online || !(global.MIBOS_CONFIG && MIBOS_CONFIG.liveMode)) return;
      let pending = [];
      try { pending = await this.pendingSales(); } catch (e) { return; }
      if (!pending.length) return;
      this._syncing = true;
      try {
        const r = await this.sync();
        if (r.synced) global.UI.toast(r.message, 'success');
      } catch (e) { /* per-sale failures are recorded inside sync() */ }
      finally { this._syncing = false; }
    },

    /* Synchronization requires a confirmed backend endpoint; never marks a
       transaction server-confirmed from a local or unverified response. */
    async sync() {
      if (!this.online) return { synced: 0, message: 'Offline — synchronization paused.' };
      const saleEp = (MIBOS_CONFIG.liveMode && global.MIBOS_LIVE_ENDPOINTS) ? MIBOS_LIVE_ENDPOINTS.pos.sale : MIBOS_ENDPOINTS.pos.sale;
      if (!saleEp || MIBOS_CONFIG.demoMode) {
        return { synced: 0, message: 'Sync awaits confirmed Laravel POS endpoint.' };
      }
      const pending = await this.pendingSales();
      let synced = 0;
      for (const sale of pending) {
        try {
          const res = await API.posSale(sale);
          if (res && res.data && res.data.confirmedByServer) {
            await this.removePending(sale.localId);
            synced++;
          }
        } catch (e) {
          await tx('pending_sales', 'readwrite', store => store.put(Object.assign({}, sale, { syncError: true, lastError: 'Sync failed' })));
        }
      }
      this.emit();
      return { synced, message: synced ? synced + ' transaction(s) confirmed by server.' : 'No transactions confirmed yet.' };
    }
  };

  global.Offline = Offline;
})(window);
