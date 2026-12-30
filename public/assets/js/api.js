/* ==========================================================================
   MANAB-IBO Centralized API Service (Phase 2)
   --------------------------------------------------------------------------
   All screens call API.* rather than fetch() directly.
   - Demo mode (default): endpoint slots are null and requests resolve through
     the clearly labelled development adapter over Store.DEMO.
   - Live mode (?live=1): requests go to the confirmed contract endpoints in
     MIBOS_LIVE_ENDPOINTS (config.js) with httpOnly cookie sessions + CSRF.
     API.hydrate() loads server records into Store.DEMO so existing screens
     render server data; writes additionally sync the local copy from the
     server response. A sale is only treated as confirmed when the server
     replies confirmedByServer:true.
   Never logs tokens or payment credentials.
   ========================================================================== */
(function (global) {
  'use strict';

  const CFG = global.MIBOS_CONFIG;
  const demo = () => global.Store.DEMO;
  const liveEndpoints = () => global.MIBOS_LIVE_ENDPOINTS || {};
  const EP = () => (CFG.liveMode ? liveEndpoints() : global.MIBOS_ENDPOINTS);
  const isLive = () => !!CFG.liveMode || !CFG.demoMode;
  function connected(endpoint) { return !!endpoint && isLive(); }

  /* Transport: fetch with an XMLHttpRequest fallback (older engines/tests) */
  function http(path, options) {
    const opts = options || {};
    const url = (CFG.apiBase || '') + path;
    if (typeof global.fetch === 'function') {
      return global.fetch(url, opts).then(res => res.text().then(text => ({ status: res.status, ok: res.ok, text })));
    }
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(opts.method || 'GET', url, true);
      xhr.withCredentials = true;
      Object.entries(opts.headers || {}).forEach(([k, v]) => xhr.setRequestHeader(k, v));
      xhr.onload = () => resolve({ status: xhr.status, ok: xhr.status >= 200 && xhr.status < 300, text: xhr.responseText });
      xhr.onerror = () => reject(new Error('Network request failed.'));
      xhr.send(opts.body || null);
    });
  }

  async function request(path, options) {
    const opts = Object.assign({ method: 'GET', headers: {} }, options || {});
    const headers = Object.assign({ 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, opts.headers);
    if (CFG.csrfToken && !/^(GET|HEAD|OPTIONS)$/i.test(opts.method)) headers['X-CSRF-TOKEN'] = CFG.csrfToken;
    if (global.Store.state.session && global.Store.state.session.token && !CFG.useSessionCookie) headers['Authorization'] = 'Bearer ' + global.Store.state.session.token;
    const res = await http(path, Object.assign({}, opts, { headers, credentials: 'same-origin' }));
    if (res.status === 401 && !opts.skipAuthRedirect) {
      global.Store.logout();
      global.Router && global.Router.go('/login');
      throw new Error('Session expired. Please sign in again.');
    }
    let body = null;
    try { body = res.text ? JSON.parse(res.text) : null; } catch (_) {}
    if (!res.ok) {
      const err = new Error((body && body.message) || 'Request failed (' + res.status + ')');
      err.status = res.status; err.errors = body && body.errors;
      throw err;
    }
    return body;
  }

  function syncProduct(product, mode) {
    const list = demo().products;
    const i = list.findIndex(p => p.id === product.id);
    if (mode === 'delete') { if (i >= 0) list.splice(i, 1); return; }
    if (i >= 0) list[i] = Object.assign({}, list[i], product);
    else list.unshift(product);
  }

  const API = {
    isLive,
    request,
    _hydrated: false,

    /* Obtain a CSRF token (live mode). Login responses refresh it too. */
    async initCsrf() {
      if (!isLive()) return null;
      const ep = EP().csrf || '/api/csrf-token';
      try {
        const res = await http(ep, { method: 'GET', headers: { 'Accept': 'application/json' }, credentials: 'same-origin' });
        const body = JSON.parse(res.text || '{}');
        const token = (body.data && body.data.csrfToken) || body.csrfToken;
        if (token) CFG.csrfToken = token;
        return token;
      } catch (_) { return null; }
    },

    /* Restore/validate the cookie session on reload (live mode). */
    async me() {
      if (!connected(EP().auth && EP().auth.me)) return null;
      try {
        const res = await request(EP().auth.me, { skipAuthRedirect: true });
        const u = res && res.data;
        if (u && global.Store.state.session) {
          global.Store.setSession(Object.assign({}, global.Store.state.session, u, { token: null }));
        }
        return u;
      } catch (_) { return null; }
    },

    /* Load server records into the local store the screens render from. */
    async hydrate() {
      if (!isLive()) { API._hydrated = true; return demo(); }
      const role = (global.Store.state.session && global.Store.state.session.role) || 'owner';
      const [products, inventory, customers, suppliers, payments, dashboard] = await Promise.all([
        API.products(), API.inventory(), API.customers(), API.suppliers(), API.payments(), API.dashboard(role)
      ]);
      const D = demo();
      if (products && products.data) D.products = products.data;
      if (inventory && inventory.data) { if (inventory.data.products) D.products = inventory.data.products; if (inventory.data.warehouses) D.warehouses = inventory.data.warehouses; }
      if (customers && customers.data) D.customers = customers.data;
      if (suppliers && suppliers.data) D.suppliers = suppliers.data;
      if (payments && payments.data) D.payments = payments.data;
      if (payments && payments.providers) CFG.paymentProviders = payments.providers;
      const [employees, marketers, batches, deliveries] = await Promise.all([
        API.employees().catch(() => null),
        API.marketers().catch(() => null),
        API.batches().catch(() => null),
        API.deliveries().catch(() => null)
      ]);
      if (employees && employees.data) D.employees = employees.data;
      if (marketers && marketers.data) D.marketers = marketers.data;
      if (batches && batches.data) D.batches = batches.data;
      if (deliveries && deliveries.data) D.deliveries = deliveries.data;
      if (dashboard && dashboard.data) {
        if (dashboard.data.trend) D.salesTrend = dashboard.data.trend;
        if (dashboard.data.branches) D.branchPerformance = dashboard.data.branches;
        if (dashboard.data.transactions) D.transactions = dashboard.data.transactions;
      }
      API._hydrated = true;
      if (global.Offline) global.Offline.autoSync();
      return D;
    },

    /* Auth */
    async login(credentials) {
      if (connected(EP().auth.login)) {
        const res = await request(EP().auth.login, { method: 'POST', skipAuthRedirect: true, body: JSON.stringify({ email: credentials.email, password: credentials.password }), headers: { 'Content-Type': 'application/json' } });
        const u = (res && res.data) || {};
        if (res.csrfToken) CFG.csrfToken = res.csrfToken;
        const session = { name: u.name || credentials.name || 'User', email: u.email || credentials.email, role: u.role || credentials.role || 'owner', industry: u.industry || credentials.industry || 'supermarket', business: u.business || credentials.business || 'Demo Enterprise Ltd', branch: u.branch || credentials.branch || 'Head Office', token: null };
        global.Store.setSession(session);
        return { data: session, demo: false };
      }
      const role = credentials.role || 'owner';
      const session = { name: credentials.name || 'Demo User', email: credentials.email || 'demo@manabibo.test', role, industry: credentials.industry || 'supermarket', business: credentials.business || 'Demo Enterprise', branch: credentials.branch || 'Ikeja Central', token: null };
      global.Store.setSession(session);
      return { data: session, demo: true };
    },
    async logout() {
      if (connected(EP().auth.logout)) {
        try { await request(EP().auth.logout, { method: 'POST' }); } catch (_) { /* clear locally regardless */ }
      }
      global.Store.logout();
      API._hydrated = false;
      return { ok: true, demo: !isLive() };
    },
    async register(payload) {
      if (connected(EP().auth.register)) return request(EP().auth.register, { method: 'POST', skipAuthRedirect: true, body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
      return { data: Object.assign({ id: 'DEMO-REG' }, payload), demo: true };
    },
    async forgotPassword(email) {
      if (connected(EP().auth.forgotPassword)) return request(EP().auth.forgotPassword, { method: 'POST', skipAuthRedirect: true, body: JSON.stringify({ email }), headers: { 'Content-Type': 'application/json' } });
      return { message: 'Demo mode: no email was sent. Connect the backend to enable password resets.', demo: true };
    },
    async resetPassword(payload) {
      if (connected(EP().auth.resetPassword)) return request(EP().auth.resetPassword, { method: 'POST', skipAuthRedirect: true, body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
      return { message: 'Demo mode: password reset simulated.', demo: true };
    },

    /* Profile & onboarding (live: persisted server-side) */
    async completeOnboarding(payload) {
      const ep = EP().onboarding && EP().onboarding.complete;
      if (!connected(ep)) return { data: payload, demo: true };
      return request(ep, { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
    },
    async getWorkspace() {
      const ep = EP().workspace;
      if (!connected(ep)) {
        const D = demo();
        if (!D.workspace) {
          const s = (global.Store && global.Store.state.session) || {};
          D.workspace = { branches: s.branch ? [{ name: s.branch }] : [], warehouses: [{ name: 'Main Warehouse' }], staff: [], teamSize: null, plan: null };
        }
        return { data: D.workspace, demo: true };
      }
      return request(ep);
    },
    async addBranch(payload) {
      if (connected(EP().workspace)) {
        const res = await request(EP().workspace + '/branches', { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
        if (res && res.data) demo().workspace = res.data;
        return res;
      }
      const ws = (await API.getWorkspace()).data;
      const name = String((payload && payload.name) || '').trim();
      if (name && !ws.branches.some(b => b.name.toLowerCase() === name.toLowerCase())) ws.branches.push({ name });
      return { data: ws, demo: true };
    },
    async removeBranch(name) {
      if (connected(EP().workspace)) {
        const res = await request(EP().workspace + '/branches/' + encodeURIComponent(name), { method: 'DELETE' });
        if (res && res.data) demo().workspace = res.data;
        return res;
      }
      const ws = (await API.getWorkspace()).data;
      ws.branches = ws.branches.filter(b => b.name !== name);
      return { data: ws, demo: true };
    },
    async addWarehouse(payload) {
      if (connected(EP().workspace)) {
        const res = await request(EP().workspace + '/warehouses', { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
        if (res && res.data) demo().workspace = res.data;
        return res;
      }
      const ws = (await API.getWorkspace()).data;
      const name = String((payload && payload.name) || '').trim();
      if (name && !ws.warehouses.some(w => w.name.toLowerCase() === name.toLowerCase())) ws.warehouses.push({ name });
      return { data: ws, demo: true };
    },
    async removeWarehouse(name) {
      if (connected(EP().workspace)) {
        const res = await request(EP().workspace + '/warehouses/' + encodeURIComponent(name), { method: 'DELETE' });
        if (res && res.data) demo().workspace = res.data;
        return res;
      }
      const ws = (await API.getWorkspace()).data;
      ws.warehouses = ws.warehouses.filter(w => w.name !== name);
      return { data: ws, demo: true };
    },
    async addStaff(payload) {
      if (connected(EP().workspace)) {
        const res = await request(EP().workspace + '/staff', { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
        if (res && res.data) demo().workspace = res.data;
        return res;
      }
      const ws = (await API.getWorkspace()).data;
      const name = String((payload && payload.name) || '').trim();
      if (name) {
        const member = { name };
        if (payload.role && String(payload.role).trim()) member.role = String(payload.role).trim();
        if (payload.email && String(payload.email).trim()) member.email = String(payload.email).trim();
        const existing = ws.staff.find(x => x.name.toLowerCase() === name.toLowerCase());
        if (existing) Object.assign(existing, member); else ws.staff.push(member);
      }
      return { data: ws, demo: true };
    },
    async removeStaff(name) {
      if (connected(EP().workspace)) {
        const res = await request(EP().workspace + '/staff/' + encodeURIComponent(name), { method: 'DELETE' });
        if (res && res.data) demo().workspace = res.data;
        return res;
      }
      const ws = (await API.getWorkspace()).data;
      ws.staff = ws.staff.filter(x => x.name !== name);
      return { data: ws, demo: true };
    },
    async stockMovements(params) {
      if (connected(EP().inventory && EP().inventory.overview)) {
        const qs = params ? '?' + new URLSearchParams(params).toString() : '';
        return request('/api/inventory/movements' + qs);
      }
      return { data: demo().movements || null, demo: true };
    },
    async updateProfile(payload) {
      const ep = EP().auth && EP().auth.me;
      if (!connected(ep)) return { data: payload, demo: true };
      return request(ep, { method: 'PATCH', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
    },

    /* Products & inventory */
    async products(params) {
      if (connected(EP().products.list)) return request(EP().products.list + (params ? '?' + new URLSearchParams(params) : ''));
      return { data: demo().products, demo: true };
    },
    async saveProduct(payload) {
      if (connected(payload.id ? EP().products.update : EP().products.create)) {
        const ep = payload.id ? EP().products.update.replace(':id', payload.id) : EP().products.create;
        const res = await request(ep, { method: payload.id ? 'PUT' : 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
        if (res && res.data) syncProduct(res.data, payload.id ? 'update' : 'create');
        return res;
      }
      const list = demo().products;
      if (payload.id) {
        const i = list.findIndex(p => p.id === payload.id);
        if (i >= 0) list[i] = Object.assign({}, list[i], payload);
      } else {
        list.unshift(Object.assign({ id: 'PRD-' + (1000 + list.length + 1), status: 'active' }, payload));
      }
      return { data: payload, demo: true };
    },
    async deleteProduct(id) {
      if (connected(EP().products.delete)) {
        const res = await request(EP().products.delete.replace(':id', id), { method: 'DELETE' });
        syncProduct({ id }, 'delete');
        return res;
      }
      const i = demo().products.findIndex(p => p.id === id);
      if (i >= 0) demo().products.splice(i, 1);
      return { ok: true, demo: true };
    },
    async adjustStock(id, delta, reason) {
      const ep = EP().inventory && EP().inventory.adjust;
      if (connected(ep)) {
        const res = await request(ep, { method: 'POST', body: JSON.stringify({ id, delta, reason }), headers: { 'Content-Type': 'application/json' } });
        if (res && res.data) syncProduct(res.data, 'update');
        return res;
      }
      const p = demo().products.find(x => x.id === id);
      if (p) { p.stock = Math.max(0, p.stock + (Number(delta) || 0)); p.status = p.stock === 0 ? 'out_of_stock' : p.stock <= p.reorder ? 'low_stock' : 'active'; }
      return { data: p, demo: true };
    },
    async dashboard(role) {
      const map = EP().dashboard || {};
      const ep = map[role] || map.owner;
      if (connected(ep)) return request(ep);
      return { data: { trend: demo().salesTrend, branches: demo().branchPerformance, transactions: demo().transactions }, demo: true };
    },
    async inventory() {
      if (connected(EP().inventory.overview)) return request(EP().inventory.overview);
      return { data: { products: demo().products, warehouses: demo().warehouses }, demo: true };
    },

    /* CRM, procurement, payments */
    async customers() {
      if (connected(EP().crm.customers)) return request(EP().crm.customers);
      return { data: demo().customers, demo: true };
    },
    async createCustomer(payload) {
      if (connected(EP().crm.customers)) {
        const res = await request(EP().crm.customers, { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
        if (res && res.data) demo().customers.unshift(res.data);
        return res;
      }
      const rec = Object.assign({ id: 'CUS-DEMO-' + Date.now().toString(36).toUpperCase(), phone: '', group: 'Retail', points: 0, debt: 0, purchases: 0, status: 'active' }, payload, { demo: true });
      demo().customers.unshift(rec);
      return { data: rec, demo: true };
    },
    async suppliers() {
      if (connected(EP().procurement.suppliers)) return request(EP().procurement.suppliers);
      return { data: demo().suppliers, demo: true };
    },
    async createSupplier(payload) {
      if (connected(EP().procurement.suppliers)) {
        const res = await request(EP().procurement.suppliers, { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
        if (res && res.data) demo().suppliers.unshift(res.data);
        return res;
      }
      const rec = Object.assign({ id: 'SUP-DEMO-' + Date.now().toString(36).toUpperCase(), contact: '', phone: '', category: '', orders: 0, balance: 0, status: 'active' }, payload, { demo: true });
      demo().suppliers.unshift(rec);
      return { data: rec, demo: true };
    },

    /* Business modules (Phase 6) */
    async employees() {
      if (connected(EP().hr && EP().hr.employees)) return request(EP().hr.employees);
      return { data: demo().employees || null, demo: true };
    },
    async createEmployee(payload) {
      if (connected(EP().hr && EP().hr.employees)) {
        const res = await request(EP().hr.employees, { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
        if (res && res.data) { demo().employees = demo().employees || []; demo().employees.unshift(res.data); }
        return res;
      }
      const { employees: _seed, ...rest } = { employees: null, ...payload };
      const rec = Object.assign({ role: 'Staff', branch: 'Head Office', status: 'active' }, rest);
      demo().employees = demo().employees || [];
      demo().employees.unshift(rec);
      return { data: rec, demo: true };
    },
    async marketers() {
      if (connected(EP().marketing && EP().marketing.marketers)) return request(EP().marketing.marketers);
      return { data: demo().marketers || null, demo: true };
    },
    async batches() {
      if (connected(EP().manufacturing && EP().manufacturing.batches)) return request(EP().manufacturing.batches);
      return { data: demo().batches || null, demo: true };
    },
    async createBatch(payload) {
      if (connected(EP().manufacturing && EP().manufacturing.batches)) {
        const res = await request(EP().manufacturing.batches, { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
        if (res && res.data) { demo().batches = demo().batches || []; demo().batches.unshift(res.data); }
        return res;
      }
      const rec = Object.assign({ id: 'BK-DEMO', produced: 0, status: 'processing' }, payload);
      demo().batches = demo().batches || [];
      demo().batches.unshift(rec);
      return { data: rec, demo: true };
    },
    async deliveries() {
      if (connected(EP().logistics && EP().logistics.deliveries)) return request(EP().logistics.deliveries);
      return { data: demo().deliveries || null, demo: true };
    },
    async createDelivery(payload) {
      if (connected(EP().logistics && EP().logistics.deliveries)) {
        const res = await request(EP().logistics.deliveries, { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
        if (res && res.data) { demo().deliveries = demo().deliveries || []; demo().deliveries.unshift(res.data); }
        return res;
      }
      const rec = Object.assign({ id: 'WB-DEMO', operator: 'Unassigned', status: 'pending' }, payload);
      demo().deliveries = demo().deliveries || [];
      demo().deliveries.unshift(rec);
      return { data: rec, demo: true };
    },
    async payments() {
      if (connected(EP().payments.transactions)) return request(EP().payments.transactions);
      return { data: demo().payments, providers: CFG.paymentProviders, demo: true };
    },
    async providers() {
      if (connected(EP().payments.providers)) return request(EP().payments.providers);
      return { data: CFG.paymentProviders, demo: true };
    },

    /* POS — a sale counts as confirmed ONLY when the server says so */
    async posSale(sale) {
      const ep = EP().pos && EP().pos.sale;
      if (!connected(ep)) return Promise.reject(new Error('POS endpoint not configured. See config.js (MIBOS_LIVE_ENDPOINTS).'));
      const payload = Object.assign({}, sale);
      // Internal IndexedDB scope keys are not part of the POS contract.
      delete payload.__offlineBusiness;
      delete payload.__offlineBranch;
      delete payload.cacheKey;
      const res = await request(ep, { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' } });
      // Retail POS reloads its own branch-scoped catalogue after confirmation.
      // Do not hydrate the legacy demo store from the unscoped legacy endpoint
      // while a retail screen is active.
      if (!global.RetailPages || !global.RetailPages.isRetailRoute || !global.RetailPages.isRetailRoute()) {
        try { const p = await API.products(); if (p && p.data) demo().products = p.data; } catch (_) {}
      }
      return res;
    },

    /* Reports */
    async generateReport(type, format) {
      const ep = EP().reports && EP().reports.generate;
      if (!connected(ep)) return Promise.reject(new Error('Report endpoint not configured. See config.js.'));
      const res = await request(ep, { method: 'POST', body: JSON.stringify({ type, format: format || 'csv' }), headers: { 'Content-Type': 'application/json' } });
      return res && res.data;
    },
    reportDownloadUrl(id) {
      const ep = EP().reports && EP().reports.download;
      return ep ? (CFG.apiBase || '') + ep.replace(':id', id) : null;
    },

    /* Retail & Supermarket command centre. These are confirmed Laravel
       endpoints only: demo mode never substitutes Store.DEMO records. */
    retailRequest(path, params, options) {
      const ep = (liveEndpoints().retail || {});
      if (!isLive() || !ep.dashboard) {
        return Promise.reject(new Error('The Laravel retail API is required for this command centre. Open live mode with the Laravel backend connected.'));
      }
      const query = new URLSearchParams();
      Object.entries(params || {}).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') query.append(key, value);
      });
      const suffix = query.toString() ? '?' + query.toString() : '';
      return request(path + suffix, options || {});
    },
    retailContext(params) {
      return API.retailRequest(liveEndpoints().retail.context, params);
    },
    retailDashboard(params) {
      return API.retailRequest(liveEndpoints().retail.dashboard, params);
    },
    retailList(module, params) {
      const path = liveEndpoints().retail.modules.replace(':module', encodeURIComponent(module));
      return API.retailRequest(path, params);
    },
    retailCreate(module, payload, params) {
      const path = liveEndpoints().retail.modules.replace(':module', encodeURIComponent(module));
      return API.retailRequest(path, params || {}, { method: 'POST', body: JSON.stringify(payload || {}), headers: { 'Content-Type': 'application/json' } });
    },
    retailUpdate(module, id, payload, params) {
      const path = liveEndpoints().retail.modules.replace(':module', encodeURIComponent(module)) + '/' + encodeURIComponent(id);
      return API.retailRequest(path, params || {}, { method: 'PUT', body: JSON.stringify(payload || {}), headers: { 'Content-Type': 'application/json' } });
    },
    retailAction(module, id, action, payload, params) {
      const path = liveEndpoints().retail.modules.replace(':module', encodeURIComponent(module)) + '/' + encodeURIComponent(id) + '/' + action;
      return API.retailRequest(path, params || {}, { method: 'POST', body: JSON.stringify(payload || {}), headers: { 'Content-Type': 'application/json' } });
    },
    retailReport(type, params) {
      const path = liveEndpoints().retail.reports.replace(':type', encodeURIComponent(type));
      return API.retailRequest(path, params);
    },
    retailSettings(params) {
      return API.retailRequest(liveEndpoints().retail.settings, params);
    },
    saveRetailSettings(payload, params) {
      return API.retailRequest(liveEndpoints().retail.settings, params, { method: 'PUT', body: JSON.stringify(payload || {}), headers: { 'Content-Type': 'application/json' } });
    },
    retailNotifications(params) {
      return API.retailRequest(liveEndpoints().retail.notifications, params);
    },
    readRetailNotifications(id, params) {
      return API.retailRequest(liveEndpoints().retail.notifications + '/read', params, { method: 'POST', body: JSON.stringify(id ? { id } : {}), headers: { 'Content-Type': 'application/json' } });
    },
    retailSearch(q, params) {
      return API.retailRequest(liveEndpoints().retail.search, Object.assign({ q }, params || {}));
    },
    retailBranchAccess(params) {
      return API.retailRequest(liveEndpoints().retail.branchAccess, params);
    },
    createRetailBranchAccess(payload, params) {
      return API.retailRequest(liveEndpoints().retail.branchAccess, params, { method: 'POST', body: JSON.stringify(payload || {}), headers: { 'Content-Type': 'application/json' } });
    },
    deleteRetailBranchAccess(id, params) {
      return API.retailRequest(liveEndpoints().retail.branchAccess + '/' + encodeURIComponent(id), params, { method: 'DELETE' });
    },

    /* Writes without a confirmed backend path fail explicitly. */
    unconfigured(name) { return Promise.reject(new Error('Endpoint not yet configured: ' + name + '. See public/assets/js/config.js.')); }
  };

  global.API = API;
})(window);
