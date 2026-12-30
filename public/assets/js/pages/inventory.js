/* MANAB-IBO Products & Inventory */
(function (global) {
  'use strict';
  const U = global.UI;
  const root = () => document.getElementById('app-root');
  const ind = () => Store.industry();

  function fallbackMovements() {
    const prod = id => (Store.DEMO.products || []).find(x => x.id === id);
    return [
      { productId: 'PRD-1003', delta: -12, reason: 'POS sale TXN-8839', source: 'sale', at: '2026-12-30T09:15:00.000Z' },
      { productId: 'PRD-1001', delta: 48, reason: 'Supplier delivery - Delta Foods Ltd', source: 'adjust', at: '2026-12-29T16:40:00.000Z' },
      { productId: 'PRD-1005', delta: -5, reason: 'POS sale TXN-8837', source: 'sale', at: '2026-12-29T11:02:00.000Z' },
      { productId: 'PRD-1002', delta: 20, reason: 'Stock count correction', source: 'adjust', at: '2026-12-28T15:20:00.000Z' }
    ].map(m => ({ ...m, productName: (prod(m.productId) || {}).name || m.productId, balanceAfter: (prod(m.productId) || {}).stock || 0 }));
  }

  function renderMovementsInto(hostId) {
    const host = document.getElementById(hostId);
    if (!host) return;
    const PAGE = 20;
    const state = { rows: [], offset: 0, total: null, loading: false };
    const rowHtml = m => `<tr><td>${U.escapeHtml(m.productName)}</td><td class="num" style="color:${m.delta >= 0 ? 'var(--teal)' : 'var(--red)'}">${m.delta >= 0 ? '+' : ''}${U.num(m.delta)}</td><td class="num">${U.num(m.balanceAfter)}</td><td>${U.escapeHtml(m.reason)}</td><td>${U.date(m.at)}</td></tr>`;
    const draw = () => {
      const rows = state.rows.length ? state.rows : fallbackMovements();
      const hasMore = state.total != null && state.offset < state.total;
      host.innerHTML = `<div class="card" style="margin-top:20px"><div class="card-header"><h2>Recent stock movements</h2>${MIBOS_CONFIG.liveMode ? '' : '<span class="demo-tag">Demo data</span>'}</div><div class="table-wrap"><table class="table"><thead><tr><th>Product</th><th class="num">Change</th><th class="num">Balance after</th><th>Reason</th><th>When</th></tr></thead><tbody>${rows.map(rowHtml).join('')}</tbody></table></div>${hasMore ? '<div style="padding:14px 20px;text-align:center;border-top:1px solid var(--border)"><button class="btn btn-outline" id="mov-load-more" type="button">Load more</button></div>' : ''}</div>`;
      const btn = host.querySelector('#mov-load-more');
      if (btn) btn.addEventListener('click', loadPage);
    };
    const loadPage = async () => {
      if (state.loading) return;
      state.loading = true;
      try {
        const res = await API.stockMovements({ limit: PAGE, offset: state.offset });
        const page = (res && res.data) || [];
        state.rows = state.rows.concat(Array.isArray(page) ? page : []);
        state.offset += page.length || 0;
        state.total = (res && res.meta && typeof res.meta.total === 'number') ? res.meta.total : state.offset;
      } catch (e) { state.total = state.offset; }
      state.loading = false;
      draw();
    };
    if (MIBOS_CONFIG.liveMode) loadPage();
    else { state.rows = (Store.DEMO.movements && Store.DEMO.movements.length) ? Store.DEMO.movements.slice() : []; draw(); }
  }

  function productsPage() {
    const I = ind();
    // Live mode: ensure server products are hydrated (API.hydrate normally ran at shell entry).
    if (MIBOS_CONFIG.liveMode && !(Store.DEMO.products && Store.DEMO.products.length)) {
      API.listProducts().catch(() => null);
    }
    root().querySelector('#page-content').innerHTML = `
      <div class="page-head"><div><h1>${I.itemLabel}s & Catalog</h1><p>Manage ${I.itemLabel.toLowerCase()}s, pricing, brands and suppliers.</p></div>
      <div class="page-actions"><button class="btn btn-outline" id="btn-import">${U.icon('download')} Import</button><button class="btn btn-primary" id="btn-add">${U.icon('plus')} Add ${I.itemLabel}</button></div></div>
      ${U.demoBanner()}
      <div id="products-table"></div>`;
    const table = U.dataTable(document.getElementById('products-table'), {
      title: 'Products', rows: Store.DEMO.products.slice(), pageSize: 8, sortKey: 'name',
      searchPlaceholder: 'Search by name, SKU, brand or supplier...',
      filters: [
        { key: 'status', label: 'Status', options: [{ value: 'active', label: 'Active' }, { value: 'low_stock', label: 'Low stock' }, { value: 'out_of_stock', label: 'Out of stock' }] },
        { key: 'category', label: 'Category', options: Store.DEMO.categories.map(c => ({ value: c, label: c })) }
      ],
      columns: [
        { key: 'name', label: I.itemLabel, render: r => `<strong>${U.escapeHtml(r.name)}</strong><br><small style="color:var(--muted)">${U.escapeHtml(r.sku)} · ${U.escapeHtml(r.brand)}</small>` },
        { key: 'category', label: 'Category' },
        { key: 'cost', label: 'Cost', num: true, render: r => U.money(r.cost) },
        { key: 'price', label: 'Price', num: true, render: r => U.money(r.price) },
        { key: 'stock', label: I.stockLabel, num: true, render: r => `${U.num(r.stock)} ${U.escapeHtml(r.unit)}` },
        { key: 'status', label: 'Status', render: r => U.badge(r.status) }
      ],
      actions: r => `<button class="btn btn-sm btn-outline" data-action="edit" data-id="${r.id}">${U.icon('edit')} Edit</button> <button class="btn btn-sm btn-ghost" data-action="delete" data-id="${r.id}" aria-label="Delete ${U.escapeHtml(r.name)}">${U.icon('trash')}</button>`,
      bulkActions: [{ key: 'export', label: 'Export selected' }, { key: 'deactivate', label: 'Deactivate' }],
      onBulk(key, ids) { U.toast(key === 'export' ? ids.length + ' item(s) queued for export (demo).' : ids.length + ' item(s) deactivated (demo).', 'success'); },
      onRowAction(action, row, refresh) {
        if (action === 'edit') productModal(row, refresh);
        if (action === 'delete') U.confirmDialog('Delete ' + I.itemLabel.toLowerCase() + '?', '"' + row.name + '" will be removed from the catalog. This cannot be undone.', async () => { await API.deleteProduct(row.id); refresh(Store.DEMO.products.slice()); U.toast(I.itemLabel + ' deleted.', 'success'); }, 'Delete');
      }
    });
    document.getElementById('btn-add').addEventListener('click', () => productModal(null, table.refresh));
    document.getElementById('btn-import').addEventListener('click', () => U.toast('Demo mode: CSV import is simulated.', 'warning'));
    const movHost = document.createElement('div');
    movHost.id = 'movements-host';
    root().querySelector('#page-content').appendChild(movHost);
    renderMovementsInto('movements-host');
  }

  function productModal(existing, refresh) {
    const I = ind();
    const p = existing || { name: '', sku: '', category: Store.DEMO.categories[0], brand: Store.DEMO.brands[0], unit: Store.DEMO.units[0], cost: '', price: '', stock: 0, reorder: 10, supplier: Store.DEMO.suppliers[0].name };
    const { close } = U.modal({
      title: (existing ? 'Edit ' : 'Add ') + I.itemLabel,
      body: `<form id="prod-form">
        <div class="field"><label for="pf-name">${I.itemLabel} name *</label><input class="input" id="pf-name" value="${U.escapeHtml(p.name)}" required></div>
        <div class="form-grid"><div class="field"><label for="pf-sku">SKU / Barcode</label><input class="input" id="pf-sku" value="${U.escapeHtml(p.sku)}" placeholder="SUP-XXX-001"></div>
        <div class="field"><label for="pf-unit">Unit</label><select class="select" id="pf-unit">${Store.DEMO.units.map(u => `<option ${u === p.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></div></div>
        <div class="form-grid"><div class="field"><label for="pf-cat">Category</label><select class="select" id="pf-cat">${Store.DEMO.categories.map(c => `<option ${c === p.category ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div class="field"><label for="pf-brand">Brand</label><select class="select" id="pf-brand">${Store.DEMO.brands.map(b => `<option ${b === p.brand ? 'selected' : ''}>${b}</option>`).join('')}</select></div></div>
        <div class="form-grid"><div class="field"><label for="pf-cost">Cost price (₦) *</label><input class="input" id="pf-cost" type="number" min="0" step="0.01" value="${p.cost}" required></div>
        <div class="field"><label for="pf-price">Selling price (₦) *</label><input class="input" id="pf-price" type="number" min="0" step="0.01" value="${p.price}" required></div></div>
        <div class="form-grid"><div class="field"><label for="pf-stock">${I.stockLabel} on hand</label><input class="input" id="pf-stock" type="number" min="0" value="${p.stock}"></div>
        <div class="field"><label for="pf-reorder">Reorder level</label><input class="input" id="pf-reorder" type="number" min="0" value="${p.reorder}"></div></div>
        <div class="field"><label for="pf-sup">Supplier</label><select class="select" id="pf-sup">${Store.DEMO.suppliers.map(s => `<option ${s.name === p.supplier ? 'selected' : ''}>${s.name}</option>`).join('')}</select></div>
      </form>`,
      footer: `<button type="button" class="btn btn-outline" data-close>Cancel</button><button type="button" class="btn btn-primary" id="pf-save">${existing ? 'Save changes' : 'Add ' + I.itemLabel}</button>`,
      onOpen(el, closeFn) {
        el.querySelector('#pf-save').addEventListener('click', async () => {
          const payload = Object.assign({}, existing || {}, {
            name: el.querySelector('#pf-name').value.trim(), sku: el.querySelector('#pf-sku').value.trim() || ('SKU-' + Date.now().toString(36).toUpperCase()),
            unit: el.querySelector('#pf-unit').value, category: el.querySelector('#pf-cat').value, brand: el.querySelector('#pf-brand').value,
            cost: Number(el.querySelector('#pf-cost').value) || 0, price: Number(el.querySelector('#pf-price').value) || 0,
            stock: Number(el.querySelector('#pf-stock').value) || 0, reorder: Number(el.querySelector('#pf-reorder').value) || 0,
            supplier: el.querySelector('#pf-sup').value
          });
          if (!payload.name) { U.toast(I.itemLabel + ' name is required.', 'error'); return; }
          await API.saveProduct(payload);
          closeFn(); refresh(Store.DEMO.products.slice());
          U.toast(I.itemLabel + (existing ? ' updated.' : ' added.'), 'success');
        });
      }
    });
    return close;
  }

  function inventoryPage() {
    const I = ind();
    root().querySelector('#page-content').innerHTML = `
      <div class="page-head"><div><h1>Inventory & ${I.stockLabel}</h1><p>Multi-warehouse stock, movements and valuation.</p></div>
      <div class="page-actions"><button class="btn btn-outline" id="btn-receive">${U.icon('plus')} Receive stock</button><button class="btn btn-primary" id="btn-count">${U.icon('check')} Stock count</button></div></div>
      ${U.demoBanner()}
      <div class="kpi-grid">
        <div class="card kpi-card"><div class="kpi-top"><span class="kpi-label">Total ${I.stockLabel}</span><span class="kpi-icon">${U.icon('layers')}</span></div><div class="kpi-value">${U.num(Store.DEMO.products.reduce((a, p) => a + p.stock, 0))}</div><div class="kpi-foot">Units across 4 warehouses</div></div>
        <div class="card kpi-card"><div class="kpi-top"><span class="kpi-label">Stock Value (cost)</span><span class="kpi-icon teal">${U.icon('wallet')}</span></div><div class="kpi-value">${U.money(Store.DEMO.products.reduce((a, p) => a + p.stock * p.cost, 0))}</div><div class="kpi-foot">Illustrative valuation</div></div>
        <div class="card kpi-card"><div class="kpi-top"><span class="kpi-label">Low Stock</span><span class="kpi-icon amber">${U.icon('alert')}</span></div><div class="kpi-value">${Store.DEMO.products.filter(p => p.status !== 'active').length}</div><div class="kpi-foot">Action required</div></div>
        <div class="card kpi-card"><div class="kpi-top"><span class="kpi-label">Expiring ≤ 30 days</span><span class="kpi-icon red">${U.icon('clock')}</span></div><div class="kpi-value">3</div><div class="kpi-foot">Batch alerts</div></div>
      </div>
      <div class="card"><div class="card-header"><h2>Warehouses</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>Warehouse</th><th>Branch</th><th>Type</th><th class="num">Bins</th><th>Status</th></tr></thead><tbody>${Store.DEMO.warehouses.map(w => `<tr><td><strong>${U.escapeHtml(w.name)}</strong></td><td>${U.escapeHtml(w.branch)}</td><td>${U.escapeHtml(w.type)}</td><td class="num">${w.bins}</td><td>${U.badge(w.status)}</td></tr>`).join('')}</tbody></table></div></div>
      <div id="inv-table"></div>`;
    U.dataTable(document.getElementById('inv-table'), {
      title: 'Stock levels', rows: Store.DEMO.products.slice(), pageSize: 8, sortKey: 'stock',
      columns: [
        { key: 'name', label: I.itemLabel, render: r => `<strong>${U.escapeHtml(r.name)}</strong><br><small style="color:var(--muted)">${U.escapeHtml(r.sku)}</small>` },
        { key: 'stock', label: I.stockLabel, num: true, render: r => `${U.num(r.stock)} ${U.escapeHtml(r.unit)}` },
        { key: 'reorder', label: 'Reorder level', num: true },
        { key: 'batch', label: 'Batch' },
        { key: 'expiry', label: 'Expiry', render: r => U.date(r.expiry) },
        { key: 'status', label: 'Status', render: r => U.badge(r.status) }
      ],
      actions: r => `<button class="btn btn-sm btn-outline" data-action="adjust" data-id="${r.id}">Adjust</button> <button class="btn btn-sm btn-outline" data-action="transfer" data-id="${r.id}">Transfer</button>`,
      onRowAction(action, row, refresh) {
        if (action === 'adjust') {
          U.modal({ title: 'Adjust stock — ' + row.name, body: `<div class="field"><label for="adj-qty">Quantity change (+ / −)</label><input class="input" id="adj-qty" type="number" value="10"></div><div class="field"><label for="adj-note">Reason</label><select class="select" id="adj-note"><option>Stock count correction</option><option>Damage / spoilage</option><option>Found stock</option></select></div>`,
            footer: `<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" id="adj-save">Apply adjustment</button>`,
            onOpen(el, close) { el.querySelector('#adj-save').addEventListener('click', async () => {
              const delta = Number(el.querySelector('#adj-qty').value) || 0;
              const reason = el.querySelector('#adj-note').value;
              try {
                await API.adjustStock(row.id, delta, reason);
                close(); refresh(Store.DEMO.products.slice()); renderMovementsInto('movements-host');
                U.toast(MIBOS_CONFIG.liveMode ? 'Stock adjusted on server.' : 'Stock adjusted (demo).', 'success');
              } catch (e) { U.toast('Adjustment failed: ' + e.message, 'error'); }
            }); } });
        } else U.toast('Demo mode: transfer is simulated.', 'warning');
      }
    });
    document.getElementById('btn-receive').addEventListener('click', () => U.toast('Demo mode: goods-received flow is simulated.', 'warning'));
    document.getElementById('btn-count').addEventListener('click', () => U.toast('Demo mode: stock count session started.', 'success'));
    const movHost2 = document.createElement('div');
    movHost2.id = 'movements-host';
    root().querySelector('#page-content').appendChild(movHost2);
    renderMovementsInto('movements-host');
  }

  global.InventoryPages = { productsPage, inventoryPage };
})(window);
