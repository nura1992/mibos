/* Branch POS built on the shared RetailPages shell. Product prices, stock,
   discounts and sale confirmation always come from Laravel. */
(function (global) {
  'use strict';
  const U = global.UI;
  const R = () => global.RetailPages;
  const esc = U.escapeHtml;
  const S = { loaded: false, loading: null, products: [], customers: [], cart: [], customerId: '', paymentMethod: 'Cash', priceLevel: '', discountPercent: 0, query: '', cameraStream: null, detector: null, scanTimer: null };
  const body = () => document.getElementById('pos-body');
  const product = id => S.products.find(p => String(p.id) === String(id));
  const money = value => U.money(Number(value || 0));
  const lineProduct = line => product(line.productId || line.id);
  function currentBranch() { return R().currentBranch(); }
  function params(extra) { return R().branchParams(extra); }
  function offlineScope() { return { business: Store.state.session.business, branch: currentBranch() }; }

  async function load(force) {
    if (S.loading && !force) return S.loading;
    S.loading = (async () => {
      let serverError = null;
      try {
        const [products, customers] = await Promise.all([
          API.retailList('products', params({ per_page: 100 })),
          API.retailList('customers', params({ per_page: 100 }))
        ]);
        S.products = products.data || [];
        S.customers = customers.data || [];
        if (global.Offline && global.Offline.cacheProducts) await global.Offline.cacheProducts(S.products, offlineScope());
      } catch (e) {
        serverError = e;
        if (global.Offline && global.Offline.getProducts) S.products = await global.Offline.getProducts(offlineScope());
        if (!S.products.length) throw e;
      }
      if (R().state.active !== 'sales_pos') { S.loading = null; return; }
      S.loaded = true;
      S.loading = null;
      renderBody({ message: serverError ? 'Live catalogue unavailable; showing previously cached branch products. New sales can only be queued offline.' : '' });
    })();
    return S.loading;
  }

  function render() {
    if (!R().canAccess()) return;
    const content = document.getElementById('page-content');
    if (!content) return;
    content.innerHTML = R().pageHead(R().moduleFor('sales_pos'), `<button type="button" class="btn btn-outline" data-pos-action="held">${U.icon('clock')} Held sales</button><button type="button" class="btn btn-outline" data-pos-action="queue">${U.icon('refresh')} Offline queue</button>`) + '<div id="pos-body"><div class="card loading-card"><p>Loading the branch catalogue and customers…</p></div></div>';
    R().bindCommon('sales_pos');
    const actions = content.querySelector('[data-pos-action="held"]');
    if (actions) actions.addEventListener('click', showHeld);
    const queue = content.querySelector('[data-pos-action="queue"]');
    if (queue) queue.addEventListener('click', showQueue);
    if (!S.loaded && !S.loading) load().catch(e => { const b = body(); if (b) b.innerHTML = `<div class="card error-card"><div class="empty-state">${U.icon('alert')}<h3>POS catalogue unavailable</h3><p>${esc(e.message)}</p><p>Connect the Laravel backend or restore a previously cached branch catalogue.</p><button class="btn btn-outline" data-pos-retry>Retry</button></div></div>`; const retry = content.querySelector('[data-pos-retry]'); if (retry) retry.addEventListener('click', () => render()); });
    else if (S.loaded) renderBody();
  }

  function renderBody(notice) {
    const host = body(); if (!host) return;
    const q = S.query.trim().toLowerCase();
    const products = S.products.filter(p => !q || [p.name, p.sku, p.brand, p.category].join(' ').toLowerCase().includes(q));
    const levels = [...new Set(S.products.flatMap(p => (p.price_levels || []).map(l => l.label)).filter(Boolean))];
    const customerOptions = S.customers.map(c => `<option value="${esc(c.id)}" ${S.customerId === c.id ? 'selected' : ''}>${esc(c.name)}${c.phone ? ' · ' + esc(c.phone) : ''}</option>`).join('');
    host.innerHTML = `${notice && notice.message ? `<div class="alert alert-warning">${U.icon('wifiOff')}<div>${esc(notice.message)}</div></div>` : ''}
      <div class="pos-layout"><section class="card pos-catalogue"><div class="card-header"><div><h2>Catalogue & barcode</h2><p>${S.products.length} branch product(s) · server catalogue</p></div><span class="sync-pill">${U.icon(navigator.onLine ? 'wifi' : 'wifiOff')} ${navigator.onLine ? 'Online' : 'Offline'}</span></div>
        <div class="pos-scan-row"><label class="field"><span>Scan or enter SKU</span><input class="input" id="pos-scan-input" autocomplete="off" placeholder="SKU / barcode, then Enter"></label><button type="button" class="btn btn-outline" data-pos-action="camera">${U.icon('search')} Camera scan</button></div>
        <label class="field pos-search"><span>Search catalogue</span><input class="input" id="pos-product-search" type="search" value="${esc(S.query)}" placeholder="Name, SKU, brand or category"></label>
        <div class="pos-product-list">${products.length ? products.map(p => `<article class="pos-product"><div><strong>${esc(p.name)}</strong><small>${esc(p.sku || p.id)} · ${esc(p.category || 'Uncategorised')}</small></div><div class="pos-product-meta"><strong>${money(p.price)}</strong><span class="${Number(p.stock) <= 0 ? 'text-danger' : ''}">${U.num(p.stock)} in stock</span></div><button type="button" class="btn btn-sm btn-primary" data-add-product="${esc(p.id)}" ${Number(p.stock) <= 0 ? 'disabled' : ''}>${U.icon('plus')} Add</button></article>`).join('') : U.emptyState('No products found', 'Try another search or load the branch catalogue.')}</div>
      </section><section class="card pos-cart"><div class="card-header"><div><h2>Current sale</h2><p>${S.cart.length} line(s)</p></div><button type="button" class="btn btn-sm btn-ghost" data-pos-action="clear">Clear</button></div>
        <div class="pos-cart-lines">${S.cart.length ? S.cart.map((line, index) => cartLine(line, index)).join('') : '<div class="empty-state compact"><p>Add a product or scan a SKU to start a sale.</p></div>'}</div>
        <div class="pos-checkout-fields"><label class="field"><span>Customer</span><select class="select" id="pos-customer"><option value="">Walk-in customer</option>${customerOptions}</select></label><label class="field"><span>Payment method</span><select class="select" id="pos-payment">${['Cash', 'Bank Transfer', 'Card'].map(m => `<option ${S.paymentMethod === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label><label class="field"><span>Price level</span><select class="select" id="pos-price-level"><option value="">Catalogue price</option>${levels.map(l => `<option value="${esc(l)}" ${S.priceLevel === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label><label class="field"><span>Discount % (all lines)</span><input class="input" id="pos-discount" type="number" min="0" max="100" step="0.1" value="${esc(S.discountPercent)}"></label></div>
        <div class="pos-total"><span>Estimated subtotal<small>Server recalculates prices and tax</small></span><strong>${money(estimate().subtotal)}</strong></div><div class="pos-total"><span>Estimated VAT (7.5%)</span><strong>${money(estimate().tax)}</strong></div><div class="pos-total grand"><span>Estimated total</span><strong>${money(estimate().total)}</strong></div>
        <div class="pos-checkout-actions"><button type="button" class="btn btn-outline" data-pos-action="hold" ${S.cart.length ? '' : 'disabled'}>${U.icon('clock')} Suspend sale</button><button type="button" class="btn btn-primary btn-lg" data-pos-action="checkout" ${S.cart.length ? '' : 'disabled'}>${U.icon('check')} Confirm sale</button></div><p class="pos-payment-note">A confirmed sale is not a confirmed gateway payment. Cash, bank and card records retain their server payment status.</p>
      </section></div><div id="pos-queue-preview"></div>`;
    bind();
  }

  function cartLine(line, index) {
    const p = lineProduct(line); if (!p) return '';
    const variants = p.variants || [];
    const selectedLevel = (p.price_levels || []).find(l => l.label === S.priceLevel);
    const unit = Number(selectedLevel ? selectedLevel.price : p.price) * (1 - Number(S.discountPercent || 0) / 100);
    return `<div class="pos-cart-line" data-line="${index}"><div class="pos-line-title"><strong>${esc(p.name)}</strong><button type="button" class="icon-btn" data-remove-line="${index}" aria-label="Remove ${esc(p.name)}">${U.icon('x')}</button></div><div class="pos-line-controls">${variants.length ? `<select class="select" data-line-variant="${index}" aria-label="Variant for ${esc(p.name)}"><option value="">Select variant</option>${variants.map(v => `<option value="${esc(v)}" ${line.variant === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>` : `<span class="muted">${esc(p.sku || p.id)}</span>`}<div class="qty-control"><button type="button" class="btn btn-sm btn-outline" data-qty="-1" data-index="${index}" aria-label="Decrease quantity">−</button><input class="input" type="number" min="1" max="${Number(p.stock)}" value="${Number(line.qty)}" data-line-qty="${index}" aria-label="Quantity for ${esc(p.name)}"><button type="button" class="btn btn-sm btn-outline" data-qty="1" data-index="${index}" aria-label="Increase quantity">+</button></div><strong>${money(unit * line.qty)}</strong></div><small>${variants.length && !line.variant ? 'Select a variant before confirming.' : 'Available: ' + U.num(p.stock)}</small></div>`;
  }
  function estimate() {
    const subtotal = S.cart.reduce((sum, line) => { const p = lineProduct(line); if (!p) return sum; const level = (p.price_levels || []).find(l => l.label === S.priceLevel); return sum + Number(level ? level.price : p.price) * (1 - Number(S.discountPercent || 0) / 100) * Number(line.qty || 0); }, 0);
    const tax = subtotal * 0.075; return { subtotal, tax, total: subtotal + tax };
  }
  function addProduct(id, variant) {
    const p = product(id); if (!p) return U.toast('Product is not in the authorized branch catalogue.', 'error');
    const selectedVariant = variant !== undefined ? variant : ((p.variants || [])[0] || '');
    const existing = S.cart.find(l => l.productId === id && (l.variant || '') === selectedVariant);
    const qty = (existing ? existing.qty : 0) + 1;
    if (qty > Number(p.stock)) return U.toast('Available stock is ' + p.stock + '.', 'warning');
    if (existing) existing.qty = qty; else S.cart.push({ productId: id, variant: selectedVariant, qty: 1 });
    renderBody();
  }
  function scan(value) {
    const q = String(value || '').trim(); if (!q) return;
    const p = S.products.find(x => String(x.sku || '').toLowerCase() === q.toLowerCase() || String(x.id).toLowerCase() === q.toLowerCase());
    if (!p) { U.toast('No branch product matches “' + q + '”.', 'error'); return; }
    addProduct(p.id); const input = document.getElementById('pos-scan-input'); if (input) { input.value = ''; input.focus(); }
  }
  function bind() {
    const host = body(); if (!host) return;
    host.querySelectorAll('[data-add-product]').forEach(b => b.addEventListener('click', () => addProduct(b.dataset.addProduct)));
    host.querySelectorAll('[data-remove-line]').forEach(b => b.addEventListener('click', () => { S.cart.splice(Number(b.dataset.removeLine), 1); renderBody(); }));
    host.querySelectorAll('[data-line-qty]').forEach(input => input.addEventListener('change', () => { const line = S.cart[Number(input.dataset.lineQty)], p = lineProduct(line); const qty = Math.max(1, Math.min(Number(p.stock), Math.floor(Number(input.value) || 1))); line.qty = qty; renderBody(); }));
    host.querySelectorAll('[data-qty]').forEach(b => b.addEventListener('click', () => { const line = S.cart[Number(b.dataset.index)], p = lineProduct(line); line.qty = Math.max(1, Math.min(Number(p.stock), line.qty + Number(b.dataset.qty))); renderBody(); }));
    host.querySelectorAll('[data-line-variant]').forEach(select => select.addEventListener('change', () => { const index = Number(select.dataset.lineVariant), line = S.cart[index]; const old = line.variant; line.variant = select.value; const duplicate = S.cart.findIndex((l, i) => i !== index && l.productId === line.productId && (l.variant || '') === (line.variant || '')); if (duplicate >= 0) { S.cart[duplicate].qty += line.qty; S.cart.splice(index, 1); } else if (!line.variant && old) { /* retain the selected blank variant for explicit review */ } renderBody(); }));
    const search = document.getElementById('pos-product-search'); if (search) { let timer; search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { S.query = search.value; renderBody(); const next = document.getElementById('pos-product-search'); if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); } }, 180); }); }
    const scanInput = document.getElementById('pos-scan-input'); if (scanInput) scanInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); scan(scanInput.value); } });
    const customer = document.getElementById('pos-customer'); if (customer) customer.addEventListener('change', () => { S.customerId = customer.value; });
    const payment = document.getElementById('pos-payment'); if (payment) payment.addEventListener('change', () => { S.paymentMethod = payment.value; });
    const level = document.getElementById('pos-price-level'); if (level) level.addEventListener('change', () => { S.priceLevel = level.value; renderBody(); });
    const discount = document.getElementById('pos-discount'); if (discount) discount.addEventListener('change', () => { S.discountPercent = Math.max(0, Math.min(100, Number(discount.value) || 0)); renderBody(); });
    host.querySelectorAll('[data-pos-action]').forEach(b => b.addEventListener('click', () => posAction(b.dataset.posAction)));
  }
  function posAction(action) {
    if (action === 'clear') { S.cart = []; renderBody(); }
    if (action === 'checkout') checkout();
    if (action === 'hold') holdSale();
    if (action === 'camera') startCamera();
  }
  function payload() {
    const customer = S.customers.find(c => c.id === S.customerId);
    return { branch: currentBranch(), customer: customer ? customer.name : 'Walk-in customer', customer_id: customer ? customer.id : null, paymentMethod: S.paymentMethod, priceLevel: S.priceLevel || null, discountPercent: Number(S.discountPercent || 0), cashier: Store.state.session.name, items: S.cart.map(l => ({ id: l.productId, qty: Number(l.qty), variant: l.variant || null })) };
  }
  async function checkout() {
    if (!S.cart.length) return;
    const invalid = S.cart.find(l => { const p = lineProduct(l); return !p || Number(l.qty) < 1 || Number(l.qty) > Number(p.stock) || ((p.variants || []).length && !l.variant); });
    if (invalid) return U.toast('Check quantities, stock and variant selection before confirming.', 'error');
    const data = payload(), button = body() && body().querySelector('[data-pos-action="checkout"]'); if (button) button.disabled = true;
    if (!navigator.onLine && MIBOS_CONFIG.offlineApproved && MIBOS_CONFIG.liveMode) { await queueOffline(data, 'Offline sale queued; not confirmed by the server.'); return; }
    try {
      const res = await API.posSale(data);
      if (!res || !res.data || !res.data.confirmedByServer) throw new Error('The server did not confirm this sale.');
      S.cart = []; renderBody(); await load(true).catch(() => {}); showReceipt(res.data);
    } catch (e) {
      if (!e.status && MIBOS_CONFIG.offlineApproved && MIBOS_CONFIG.liveMode) return queueOffline(data, 'Network unavailable; sale queued for synchronization, not confirmed.');
      U.toast(e.message + (e.errors ? ' ' + Object.values(e.errors).flat().join(' ') : ''), 'error');
      if (button) button.disabled = false;
    }
  }
  async function queueOffline(data, message) {
    try { const queued = await Offline.queueSale(Object.assign({}, data, { estimatedTotal: estimate().total }), offlineScope()); U.toast(message + ' Local reference: ' + queued.localId, 'warning'); S.cart = []; renderBody(); showQueue(); }
    catch (e) { U.toast('Could not queue this sale: ' + e.message, 'error'); }
  }
  function showReceipt(sale) {
    U.modal({ title: 'Sale confirmed by Laravel', size: 'lg', body: `<div class="receipt"><div class="receipt-head"><strong>${esc(sale.id)}</strong><span>${esc(sale.branch || currentBranch())}</span></div><div class="sum-line"><span>Customer</span><strong>${esc(sale.customer)}</strong></div><div class="sum-line"><span>Payment method</span><strong>${esc(sale.paymentMethod)}</strong></div><div class="sum-line"><span>Sale status</span><strong>${U.badge('confirmed')}</strong></div><div class="sum-line"><span>Total</span><strong>${money(sale.total)}</strong></div><div class="alert alert-info">The sale is confirmed. Payment status is separate and may still be pending server verification.</div></div>`, footer: '<button type="button" class="btn btn-primary" data-close>New sale</button>' });
  }
  async function holdSale() {
    if (!S.cart.length) return;
    const data = payload();
    const hold = { title: 'Suspended sale · ' + (data.customer || 'Walk-in'), customer_id: data.customer_id, customer: data.customer, payment_method: data.paymentMethod, price_level: data.priceLevel, discount_percent: data.discountPercent, items: S.cart.map(l => ({ product_id: l.productId, qty: Number(l.qty), variant: l.variant || null })) };
    try { await API.retailCreate('pos_holds', hold, params()); S.cart = []; renderBody(); U.toast('Sale suspended in this branch. It has not changed stock or created a sale.', 'success'); }
    catch (e) { U.toast(e.message, 'error'); }
  }
  async function showHeld() {
    try {
      const res = await API.retailList('pos_holds', params({ per_page: 100 })); const rows = (res.data || []).filter(r => r.status === 'suspended');
      U.modal({ title: 'Held branch sales', size: 'lg', body: rows.length ? `<div class="held-list">${rows.map(r => `<div class="card held-row"><div><strong>${esc(r.title)}</strong><small>${esc(r.reference)} · ${(r.details && r.details.items || []).length} line(s)</small></div><button type="button" class="btn btn-sm btn-primary" data-resume-hold="${esc(r.id)}">Resume</button></div>`).join('')}</div>` : U.emptyState('No held sales', 'Suspend a sale to keep it in this branch without changing stock.'), footer: '<button type="button" class="btn btn-outline" data-close>Close</button>', onOpen(el, close) { el.querySelectorAll('[data-resume-hold]').forEach(b => b.addEventListener('click', async () => { const row = rows.find(r => r.id === b.dataset.resumeHold); if (!row) return; const items = (row.details && row.details.items) || []; const restored = items.map(i => ({ productId: i.product_id, qty: Number(i.qty), variant: i.variant || '' })).filter(l => product(l.productId)); if (restored.length !== items.length) return U.toast('Some products are no longer in this branch catalogue.', 'error'); try { await API.retailUpdate('pos_holds', row.id, { status: 'resumed' }, params()); S.cart = restored; S.customerId = row.customer_id || ''; S.paymentMethod = (row.details && row.details.payment_method) || 'Cash'; S.priceLevel = (row.details && row.details.price_level) || ''; S.discountPercent = Number((row.details && row.details.discount_percent) || 0); close(); renderBody(); U.toast('Held sale restored. Confirm to create the server sale.', 'success'); } catch (e) { U.toast(e.message, 'error'); } })); } });
    } catch (e) { U.toast(e.message, 'error'); }
  }
  async function showQueue() {
    const rows = global.Offline ? await Offline.pendingSales(offlineScope()) : [];
    U.modal({ title: 'Offline sale queue', size: 'lg', body: rows.length ? `<div class="alert alert-warning">Queued sales are not confirmed by Laravel. Retry only while online; validation errors remain visible.</div><div class="held-list">${rows.map(r => `<div class="card held-row"><div><strong>${esc(r.localId)}</strong><small>${esc(r.customer || 'Walk-in')} · ${money(r.estimatedTotal ?? r.total)} · ${r.syncError ? 'Sync error: ' + esc(r.lastError || 'server rejected') : 'Pending sync'}</small></div><button type="button" class="btn btn-sm btn-outline" data-retry-local="${esc(r.localId)}">Retry</button><button type="button" class="btn btn-sm btn-ghost" data-discard-local="${esc(r.localId)}">Discard</button></div>`).join('')}</div>` : U.emptyState('Queue is empty', 'Offline sales will appear here until Laravel confirms them.'), footer: '<button type="button" class="btn btn-outline" data-close>Close</button>', onOpen(el, close) { el.querySelectorAll('[data-retry-local]').forEach(b => b.addEventListener('click', async () => { if (!navigator.onLine) return U.toast('Reconnect before retrying.', 'warning'); b.disabled = true; try { const res = await API.posSale(rows.find(r => r.localId === b.dataset.retryLocal)); if (res.data.confirmedByServer) { await Offline.removePending(b.dataset.retryLocal, offlineScope()); close(); U.toast('Sale confirmed by Laravel.', 'success'); await load(true).catch(() => {}); } } catch (e) { U.toast(e.message, 'error'); b.disabled = false; } })); el.querySelectorAll('[data-discard-local]').forEach(b => b.addEventListener('click', async () => { await Offline.removePending(b.dataset.discardLocal, offlineScope()); close(); U.toast('Local queued sale discarded; no server sale was created.', 'warning'); })); } });
  }
  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return U.toast('Camera access is unavailable. Use the SKU keyboard field.', 'warning');
    try {
      S.cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      if ('BarcodeDetector' in global) { try { S.detector = new global.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'code_128', 'qr_code'] }); } catch (_) { S.detector = null; } }
      U.modal({ title: 'Camera barcode scan', body: `<video id="pos-camera-video" autoplay playsinline muted style="width:100%;max-height:50vh;background:#10243A;border-radius:12px"></video><p id="pos-camera-status" class="muted">${S.detector ? 'Point the camera at a barcode.' : 'Automatic barcode detection is not supported by this browser. Use the SKU keyboard field.'}</p>`, footer: '<button type="button" class="btn btn-outline" data-close>Stop camera</button>', onOpen(el, close) { const video = el.querySelector('#pos-camera-video'); video.srcObject = S.cameraStream; const stop = () => { clearInterval(S.scanTimer); if (S.cameraStream) S.cameraStream.getTracks().forEach(t => t.stop()); S.cameraStream = null; }; el.querySelector('[data-close]').addEventListener('click', stop, true); el.closest('.modal-backdrop').addEventListener('click', e => { if (e.target === e.currentTarget) stop(); }, true); if (S.detector) S.scanTimer = setInterval(async () => { if (!video.videoWidth || !S.cameraStream) return; try { const codes = await S.detector.detect(video); if (codes.length) { const value = codes[0].rawValue; stop(); close(); scan(value); } } catch (_) {} }, 600); } });
    } catch (e) { U.toast('Camera permission failed: ' + e.message + ' Use the SKU keyboard field instead.', 'warning'); }
  }

  global.RetailPos = { render, load, state: S };
})(window);
