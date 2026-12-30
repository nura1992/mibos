/* ==========================================================================
   MANAB-IBO Offline & PWA Support
   --------------------------------------------------------------------------
   IndexedDB stores ONLY an approved product cache and locally pending
   transaction queue. Never stores payment credentials or auth tokens.
   Locally pending sales are visually distinct from server-confirmed sales.
   Retail records additionally carry business/branch metadata so a cached
   catalogue or queue can never be presented as another branch's data.
   ========================================================================== */
(function (global) {
  'use strict';

  const DB = 'manabibo-offline';
  const VER = 2;
  const PRODUCTS = 'products';
  const SCOPED_PRODUCTS = 'scoped_products';
  const PENDING = 'pending_sales';
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = indexedDB.open(DB, VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        // Keep the original stores for legacy POS compatibility. Retail uses
        // a separate keyed store so identical product IDs in two branches do
        // not overwrite one another.
        if (!db.objectStoreNames.contains(PRODUCTS)) db.createObjectStore(PRODUCTS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(SCOPED_PRODUCTS)) db.createObjectStore(SCOPED_PRODUCTS, { keyPath: 'cacheKey' });
        if (!db.objectStoreNames.contains(PENDING)) db.createObjectStore(PENDING, { keyPath: 'localId' });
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

  function normalizeScope(scope) {
    if (!scope) return null;
    return { business: String(scope.business || ''), branch: String(scope.branch || '') };
  }

  function recordScope(record) {
    return {
      business: String(record.__offlineBusiness || record.business || ''),
      branch: String(record.__offlineBranch || record.branch || '')
    };
  }

  function inScope(record, scope) {
    if (!scope) return true;
    const actual = recordScope(record);
    // When a scope is requested, missing metadata is not assumed to belong to
    // that scope. This deliberately excludes old unscoped retail cache rows.
    return !!actual.business && !!actual.branch && actual.business === scope.business && actual.branch === scope.branch;
  }

  function clean(record) {
    const copy = Object.assign({}, record);
    delete copy.__offlineBusiness;
    delete copy.__offlineBranch;
    delete copy.cacheKey;
    return copy;
  }

  function currentRetailScope() {
    try {
      const session = global.Store && global.Store.state && global.Store.state.session;
      if (!session || !global.RetailPages || !global.RetailPages.isRetailRoute || !global.RetailPages.isRetailRoute()) return null;
      return { business: session.business, branch: global.RetailPages.currentBranch() || session.branch };
    } catch (_) { return null; }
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
        // Check for a new worker on every load. The worker itself and the
        // shell are network-first, so stale retail/dashboard JS is not kept
        // alive by an old cache after a deployment.
        navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
          .then(registration => {
            if (registration.update) registration.update().catch(() => {});
          })
          .catch(() => {});
      }
    },

    async cacheProducts(products, scope) {
      if (!Array.isArray(products)) return;
      const normalized = normalizeScope(scope);
      if (!normalized) {
        await tx(PRODUCTS, 'readwrite', store => products.forEach(p => store.put(p)));
        return;
      }
      const records = products.map(p => {
        const business = p.business || normalized.business;
        const branch = p.branch || normalized.branch;
        // Never relabel a record that explicitly belongs to another scope.
        if (business !== normalized.business || branch !== normalized.branch) return null;
        return Object.assign({}, p, {
          business, branch,
          cacheKey: JSON.stringify([business, branch, String(p.id)]),
          __offlineBusiness: business, __offlineBranch: branch
        });
      }).filter(Boolean);
      await tx(SCOPED_PRODUCTS, 'readwrite', store => records.forEach(p => store.put(p)));
    },

    async getProducts(scope) {
      const normalized = normalizeScope(scope);
      try {
        if (!normalized) return await tx(PRODUCTS, 'readonly', store => store.getAll());
        const [scoped, legacy] = await Promise.all([
          tx(SCOPED_PRODUCTS, 'readonly', store => store.getAll()),
          tx(PRODUCTS, 'readonly', store => store.getAll())
        ]);
        // Prefer the scoped copy when an old unscoped cache contains the same
        // ID, but only ever return records with an exact business/branch match.
        const byId = new Map();
        legacy.concat(scoped).filter(p => inScope(p, normalized)).forEach(p => byId.set(String(p.id), clean(p)));
        return Array.from(byId.values());
      } catch (_) { return []; }
    },

    /* Only non-sensitive sale payloads: line items, totals, client refs. */
    async queueSale(sale, scope) {
      const normalized = normalizeScope(scope) || (sale && sale.branch ? {
        business: String(sale.business || (global.Store && global.Store.state && global.Store.state.session && global.Store.state.session.business) || ''),
        branch: String(sale.branch)
      } : null);
      if (normalized && ((sale.branch && sale.branch !== normalized.branch) || (sale.business && sale.business !== normalized.business))) {
        throw new Error('The queued sale does not match its authorized branch.');
      }
      const record = Object.assign({}, sale, {
        localId: global.UI.uid('LOCAL'),
        localStatus: 'pending_sync',
        createdAt: new Date().toISOString(),
        confirmedByServer: false
      });
      if (normalized && normalized.business && normalized.branch) {
        record.__offlineBusiness = normalized.business;
        record.__offlineBranch = normalized.branch;
      }
      delete record.paymentCredentials;
      delete record.cardNumber;
      delete record.pin;
      await tx(PENDING, 'readwrite', store => store.put(record));
      this.emit();
      return clean(record);
    },
    async pendingSales(scope) {
      try {
        const rows = await tx(PENDING, 'readonly', store => store.getAll());
        return rows.filter(row => inScope(row, normalizeScope(scope)));
      } catch (_) { return []; }
    },
    async removePending(localId, scope) {
      const normalized = normalizeScope(scope);
      if (normalized) {
        const record = await tx(PENDING, 'readonly', store => store.get(localId));
        if (!record || !inScope(record, normalized)) return false;
      }
      await tx(PENDING, 'readwrite', store => store.delete(localId));
      this.emit();
      return true;
    },
    async status(scope) {
      const pending = await this.pendingSales(scope);
      return { online: this.online, pendingCount: pending.length, failedCount: pending.filter(p => p.syncError).length };
    },

    /* Automatic flush of the pending queue (Phase 9): runs on reconnect,
       after login hydration, and is single-flight. No-op in demo mode and
       when the queue is empty. Sales are removed from the queue only when
       the server confirms them (see sync()). */
    async autoSync(scope) {
      const effectiveScope = scope === undefined ? currentRetailScope() : normalizeScope(scope);
      if (this._syncing || !this.online || !(global.MIBOS_CONFIG && MIBOS_CONFIG.liveMode)) return;
      let pending = [];
      try { pending = await this.pendingSales(effectiveScope); } catch (e) { return; }
      if (!pending.length) return;
      this._syncing = true;
      try {
        const r = await this.sync(effectiveScope);
        if (r.synced) global.UI.toast(r.message, 'success');
      } catch (e) { /* per-sale failures are recorded inside sync() */ }
      finally { this._syncing = false; }
    },

    /* Synchronization requires a confirmed backend endpoint; never marks a
       transaction server-confirmed from a local or unverified response. */
    async sync(scope) {
      if (!this.online) return { synced: 0, message: 'Offline — synchronization paused.' };
      const effectiveScope = scope === undefined ? currentRetailScope() : normalizeScope(scope);
      const saleEp = (MIBOS_CONFIG.liveMode && global.MIBOS_LIVE_ENDPOINTS) ? MIBOS_LIVE_ENDPOINTS.pos.sale : MIBOS_ENDPOINTS.pos.sale;
      if (!saleEp || MIBOS_CONFIG.demoMode) {
        return { synced: 0, message: 'Sync awaits confirmed Laravel POS endpoint.' };
      }
      const pending = await this.pendingSales(effectiveScope);
      let synced = 0;
      for (const stored of pending) {
        try {
          const res = await API.posSale(clean(stored));
          if (res && res.data && res.data.confirmedByServer) {
            await this.removePending(stored.localId, effectiveScope);
            synced++;
          }
        } catch (e) {
          await tx(PENDING, 'readwrite', store => store.put(Object.assign({}, stored, { syncError: true, lastError: 'Sync failed' })));
        }
      }
      this.emit();
      return { synced, message: synced ? synced + ' transaction(s) confirmed by server.' : 'No transactions confirmed yet.' };
    }
  };

  global.Offline = Offline;
})(window);
