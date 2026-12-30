/* MANAB-IBO Point of Sale with offline queue */
(function (global) {
  'use strict';
  const U = global.UI;
  const root = () => document.getElementById('app-root');
  const cart = new Map(); // id -> {product, qty}
  let activeCat = 'All';
  let payMethod = 'Cash';
  let customer = 'Walk-in customer';

  function totals() {
    let subtotal = 0, count = 0;
    cart.forEach(item => { subtotal += item.product.price * item.qty; count += item.qty; });
    const tax = subtotal * 0.075; // illustrative VAT 7.5%
    return { subtotal, tax, total: subtotal + tax, count };
  }

  function render() {
    const I = Store.industry();
    const t = totals();
    const cats = ['All'].concat(Store.DEMO.categories);
    const products = Store.DEMO.products.filter(p => activeCat === 'All' || p.category === activeCat);
    const methods = ['Cash', 'Card', 'Bank Transfer', 'POS Terminal'];
    root().querySelector('#page-content').innerHTML = `
      <div class="page-head"><div><h1>Point of Sale</h1><p>${I.saleLabel} terminal · ${U.escapeHtml(Store.state.session.branch)} · ${Offline.online ? 'Online' : 'Offline — sales will queue locally'}</p></div>
      <div class="page-actions"><button class="btn btn-outline" id="btn-suspend">${U.icon('clock')} Suspend</button><button class="btn btn-outline" id="btn-hold">${U.icon('layers')} Held sales</button><button class="btn btn-outline" id="btn-sync">${U.icon('refresh')} Sync now</button></div></div>
      ${U.demoBanner('POS figures are illustrative. Offline sales are stored locally as PENDING until the server confirms them.')}
      <div class="pos-grid">
        <div class="card pos-catalog">
          <div class="pos-search-bar"><input class="input" id="pos-search" type="search" placeholder="Scan barcode or search ${I.itemLabel.toLowerCase()}..." aria-label="Search products"><button class="btn btn-outline" id="pos-scan">${U.icon('search')} Scan</button></div>
          <div class="pos-cats">${cats.map(c => `<button class="chip ${c === activeCat ? 'active' : ''}" data-cat="${U.escapeHtml(c)}">${U.escapeHtml(c)}</button>`).join('')}</div>
          <div class="pos-products" id="pos-products">${products.map(p => `<button class="pos-product" data-add="${p.id}" ${p.stock <= 0 ? 'disabled style="opacity:.5"' : ''}><span class="pos-thumb">${U.escapeHtml(U.initials(p.name))}</span><strong>${U.escapeHtml(p.name)}</strong><span class="pos-price">${U.money(p.price)}</span><span class="pos-stock">${p.stock > 0 ? U.num(p.stock) + ' in stock' : 'Out of stock'}</span></button>`).join('') || U.emptyState('No products', 'No items in this category.')}</div>
        </div>
        <div class="card pos-cart">
          <div class="card-header"><h2>Current ${I.saleLabel.toLowerCase()}</h2><span class="badge badge-neutral">${t.count} item(s)</span></div>
          <div class="field" style="padding:10px 14px 0"><label for="pos-customer">Customer</label><select class="select" id="pos-customer">${['Walk-in customer'].concat(Store.DEMO.customers.map(c => c.name)).map(c => `<option ${c === customer ? 'selected' : ''}>${U.escapeHtml(c)}</option>`).join('')}</select></div>
          <div class="cart-items" id="cart-items">${cart.size ? Array.from(cart.values()).map(item => `<div class="cart-row"><div class="cart-name">${U.escapeHtml(item.product.name)}<small>${U.money(item.product.price)} each</small></div><div class="qty-ctrl"><button data-dec="${item.product.id}" aria-label="Decrease">−</button><span>${item.qty}</span><button data-inc="${item.product.id}" aria-label="Increase">+</button></div><strong>${U.money(item.product.price * item.qty)}</strong></div>`).join('') : `<div class="empty-state" style="padding:28px 12px">${U.icon('cart')}<h3>Cart is empty</h3><p>Add items from the catalog.</p></div>`}</div>
          <div class="cart-summary">
            <div class="sum-line"><span>Subtotal</span><span>${U.money(t.subtotal)}</span></div>
            <div class="sum-line"><span>VAT (7.5%)</span><span>${U.money(t.tax)}</span></div>
            <div class="sum-line total"><span>Total</span><span>${U.money(t.total)}</span></div>
            <div class="pay-methods">${methods.map(m => `<button class="pay-method ${m === payMethod ? 'active' : ''}" data-pay="${m}">${m}</button>`).join('')}</div>
            <button class="btn btn-primary btn-block" id="btn-checkout" ${cart.size ? '' : 'disabled'}>${U.icon('check')} Complete ${I.saleLabel.toLowerCase()} — ${U.money(t.total)}</button>
            <p style="font-size:.72rem;color:var(--muted);text-align:center;margin-top:8px">Payment status is confirmed by the server. Offline sales remain <strong>pending</strong> until synced.</p>
          </div>
        </div>
      </div>`;

    root().querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => {
      const p = Store.DEMO.products.find(x => x.id === b.dataset.add);
      const cur = cart.get(p.id);
      if (cur) cur.qty++; else cart.set(p.id, { product: p, qty: 1 });
      render();
    }));
    root().querySelectorAll('[data-inc]').forEach(b => b.addEventListener('click', () => { cart.get(b.dataset.inc).qty++; render(); }));
    root().querySelectorAll('[data-dec]').forEach(b => b.addEventListener('click', () => { const it = cart.get(b.dataset.dec); it.qty--; if (it.qty <= 0) cart.delete(b.dataset.dec); render(); }));
    root().querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => { activeCat = b.dataset.cat; render(); }));
    root().querySelectorAll('[data-pay]').forEach(b => b.addEventListener('click', () => { payMethod = b.dataset.pay; render(); }));
    root().querySelector('#pos-customer').addEventListener('change', e => { customer = e.target.value; });
    root().querySelector('#pos-search').addEventListener('input', e => {
      const q = e.target.value.toLowerCase();
      root().querySelectorAll('.pos-product').forEach(el => { el.style.display = el.textContent.toLowerCase().includes(q) ? '' : 'none'; });
    });
    root().querySelector('#pos-scan').addEventListener('click', () => U.toast('Demo mode: barcode scanner is simulated.', 'warning'));
    root().querySelector('#btn-suspend').addEventListener('click', () => { cart.clear(); render(); U.toast('Sale suspended (demo).', 'success'); });
    root().querySelector('#btn-hold').addEventListener('click', async () => {
      const pending = await Offline.pendingSales();
      U.modal({ title: 'Held / pending sales', body: pending.length ? pending.map(p => `<div class="popover-item" style="border:1px solid var(--border);border-radius:8px;margin-bottom:8px"><strong>${U.escapeHtml(p.localId)}</strong> · ${U.money(p.total)} · ${U.badge('pending', 'Pending sync')}<br><small style="color:var(--muted)">${U.date(p.createdAt)} · ${p.items.length} item(s) · ${U.escapeHtml(p.customer)}</small></div>`).join('') : U.emptyState('No pending sales', 'Offline sales will appear here until the server confirms them.'), footer: '<button class="btn btn-outline" data-close>Close</button>' });
    });
    root().querySelector('#btn-sync').addEventListener('click', async () => { const r = await Offline.sync(); U.toast(r.message, r.synced ? 'success' : 'warning'); });
    root().querySelector('#btn-checkout').addEventListener('click', async () => {
      const items = Array.from(cart.values()).map(i => ({ id: i.product.id, name: i.product.name, qty: i.qty, price: i.product.price }));
      const sale = { items, subtotal: t.subtotal, tax: t.tax, total: t.total, customer, paymentMethod: payMethod, branch: Store.state.session.branch, createdAt: new Date().toISOString() };
      if (MIBOS_CONFIG.liveMode && Offline.online) {
        try {
          const res = await API.posSale(sale);
          const confirmed = Object.assign({}, res.data, { items: (res.data && res.data.items) || sale.items });
          cart.clear(); render();
          receiptModal(confirmed);
          U.toast('Sale confirmed by server · ' + res.data.id, 'success');
          return;
        } catch (err) {
          const rec = await Offline.queueSale(sale);
          cart.clear(); render();
          receiptModal(sale);
          U.toast('Server unavailable (' + err.message + ') — sale queued locally as PENDING (' + rec.localId + ').', 'warning');
          return;
        }
      }
      if (!Offline.online || MIBOS_CONFIG.demoMode) {
        const rec = await Offline.queueSale(sale);
        U.toast('Sale recorded locally as PENDING (' + rec.localId + '). It is NOT yet confirmed by the server.', 'warning');
      } else {
        U.toast('Sale submitted for server confirmation (demo).', 'success');
      }
      cart.clear(); render();
      receiptModal(sale);
    });
  }

  function receiptModal(sale) {
    U.modal({
      title: 'Receipt',
      body: `<div class="receipt"><h4>${U.escapeHtml(Store.state.session.business)}</h4><p>${U.escapeHtml(Store.state.session.branch)} · ${U.date(sale.createdAt)}</p><hr>
        ${sale.items.map(i => `<div class="sum-line"><span>${i.qty} × ${U.escapeHtml(i.name)}</span><span>${U.money(i.qty * i.price)}</span></div>`).join('')}
        <div class="sum-line"><span>VAT</span><span>${U.money(sale.tax)}</span></div><div class="sum-line total"><span>Total</span><span>${U.money(sale.total)}</span></div>
        <p>Payment: ${U.escapeHtml(sale.paymentMethod)} · Customer: ${U.escapeHtml(sale.customer)}</p>
        ${sale.confirmedByServer ? `<div class="alert alert-success">${U.icon('check')}<div><strong>Confirmed by server.</strong> Reference ${U.escapeHtml(sale.id || '')} · Status confirmed.</div></div>` : `<div class="alert alert-warning">${U.icon('clock')}<div><strong>Pending server confirmation.</strong> This sale is stored locally and will sync automatically. Do not treat it as confirmed until the server verifies it.</div></div>`}</div>`,
      footer: `<button class="btn btn-outline" data-close>Close</button><button class="btn btn-primary" data-print>${U.icon('printer')} Print</button>`,
      onOpen(el) { el.querySelector('[data-print]').addEventListener('click', () => global.print()); }
    });
  }

  global.PosPages = { render };
})(window);
