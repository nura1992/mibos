/* MANAB-IBO Business Modules: Payments, CRM, Procurement, Finance, HR,
   Marketing, Manufacturing, Logistics, Subscription, Settings */
(function (global) {
  'use strict';
  const U = global.UI;
  const root = () => document.getElementById('app-root');
  const head = (title, sub, actions) => `<div class="page-head"><div><h1>${title}</h1><p>${sub}</p></div><div class="page-actions">${actions || ''}</div></div>${U.demoBanner()}`;

  /* Small create-form modal used by module pages (live API or demo adapter). */
  function formModal(title, fields, submitLabel, onSave) {
    const fieldHtml = fields.map(f => {
      const control = f.type === 'select'
        ? '<select class="select" id="mf-' + f.key + '">' + (f.options || []).map(o => '<option>' + U.escapeHtml(o) + '</option>').join('') + '</select>'
        : '<input class="input" id="mf-' + f.key + '" type="' + (f.type || 'text') + '"' + (f.required ? ' required' : '') + (f.min !== undefined ? ' min="' + f.min + '"' : '') + '>';
      return '<div class="field"><label for="mf-' + f.key + '">' + f.label + '</label>' + control + '</div>';
    }).join('');
    const body = '<form id="mod-form">' + fieldHtml + '</form>';
    U.modal({
      title, body,
      footer: `<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" id="mf-save" type="submit" form="mod-form">${submitLabel}</button>`,
      onOpen(el) {
        el.querySelector('#mod-form').addEventListener('submit', async e => {
          e.preventDefault();
          const vals = {};
          fields.forEach(f => { const v = el.querySelector('#mf-' + f.key).value; vals[f.key] = f.type === 'number' ? Number(v) || 0 : v.trim(); });
          try {
            const res = await onSave(vals);
            const closeBtn = el.querySelector('[data-close]');
            if (closeBtn) closeBtn.click();
            U.toast(res && res.demo ? 'Saved (demo).' : 'Saved on server.', 'success');
          } catch (err) { U.toast('Save failed: ' + err.message, 'error'); }
        });
      }
    });
  }

  /* Payments — providers are disabled until backend verification */
  function paymentsPage() {
    const providers = MIBOS_CONFIG.paymentProviders.map(p => `<div class="card" style="padding:18px"><div style="display:flex;justify-content:space-between;align-items:center"><strong>${U.escapeHtml(p.label)}</strong>${p.enabled ? U.badge('active', 'Enabled') : U.badge('pending', 'Not configured')}</div><p style="font-size:.8rem;color:var(--muted);margin:8px 0">${U.escapeHtml(p.note)}</p><button class="btn btn-sm ${p.enabled ? 'btn-outline' : 'btn-primary'}" data-provider="${p.id}">${p.enabled ? 'Manage' : 'Configure'}</button></div>`).join('');
    root().querySelector('#page-content').innerHTML = head('Payments & Settlements', 'All payment methods, provider status and reconciliation. Status is only ever confirmed by the server.', `<button class="btn btn-outline">${U.icon('download')} Export</button>`)
      + `<h2 style="margin-bottom:12px">Payment providers</h2><div class="grid-3" style="margin-bottom:24px">${providers}</div><div id="pay-table"></div>`;
    U.dataTable(document.getElementById('pay-table'), {
      title: 'Payment transactions', rows: Store.DEMO.payments.slice(), pageSize: 8, sortKey: 'date',
      columns: [
        { key: 'id', label: 'ID' }, { key: 'date', label: 'Date' }, { key: 'provider', label: 'Provider' }, { key: 'method', label: 'Method' },
        { key: 'ref', label: 'Reference' }, { key: 'amount', label: 'Amount', num: true, render: r => U.money(r.amount) },
        { key: 'status', label: 'Status', render: r => U.badge(r.status, r.status === 'confirmed' ? 'Confirmed by server' : 'Pending') }
      ],
      filters: [{ key: 'provider', label: 'Provider', options: ['Moniepoint', 'Paystack', 'Flutterwave'].map(p => ({ value: p, label: p })) }]
    });
    root().querySelectorAll('[data-provider]').forEach(b => b.addEventListener('click', () => {
      const p = MIBOS_CONFIG.paymentProviders.find(x => x.id === b.dataset.provider);
      U.modal({ title: p.label, body: `<p>${U.escapeHtml(p.note)}.</p><div class="alert alert-info">${U.icon('shield')}<div>Provider credentials are configured on the server only. They are never entered or stored in the browser. Payment success is declared only after server-side verification.</div></div>`, footer: '<button class="btn btn-outline" data-close>Close</button>' });
    }));
  }

  function customersPage() {
    root().querySelector('#page-content').innerHTML = head('Customers / CRM', 'Customer groups, loyalty, debt and purchase history.', `<button class="btn btn-primary" id="btn-add-cus">${U.icon('plus')} Add customer</button>`) + `<div id="cus-table"></div>`;
    U.dataTable(document.getElementById('cus-table'), {
      title: 'Customers', rows: Store.DEMO.customers.slice(), pageSize: 8, sortKey: 'name',
      columns: [
        { key: 'name', label: 'Customer', render: r => `<strong>${U.escapeHtml(r.name)}</strong><br><small style="color:var(--muted)">${U.escapeHtml(r.phone)}</small>` },
        { key: 'group', label: 'Group' }, { key: 'points', label: 'Loyalty points', num: true },
        { key: 'debt', label: 'Debt', num: true, render: r => U.money(r.debt) }, { key: 'purchases', label: 'Purchases', num: true },
        { key: 'status', label: 'Status', render: r => U.badge(r.status) }
      ],
      actions: r => `<button class="btn btn-sm btn-outline" data-action="view" data-id="${r.id}">View</button>`,
      onRowAction(action, row) {
        U.modal({ title: row.name, body: `<div class="sum-line"><span>Phone</span><strong>${U.escapeHtml(row.phone)}</strong></div><div class="sum-line"><span>Group</span><strong>${U.escapeHtml(row.group)}</strong></div><div class="sum-line"><span>Loyalty points</span><strong>${U.num(row.points)}</strong></div><div class="sum-line"><span>Outstanding debt</span><strong>${U.money(row.debt)}</strong></div><div class="sum-line"><span>Total purchases</span><strong>${row.purchases}</strong></div>`, footer: '<button class="btn btn-outline" data-close>Close</button>' });
      }
    });
    document.getElementById('btn-add-cus').addEventListener('click', () => {
      formModal('Add customer', [
        { key: 'name', label: 'Customer name', required: true },
        { key: 'phone', label: 'Phone' },
        { key: 'group', label: 'Group', type: 'select', options: ['Retail', 'Wholesale', 'Loyalty Gold', 'Loyalty Silver'] },
        { key: 'debt', label: 'Opening debt (NGN)', type: 'number', min: 0 }
      ], 'Add customer', async vals => { const res = await API.createCustomer(vals); if (res && res.data) customersPage(); return res; });
    });
  }

  function suppliersPage() {
    root().querySelector('#page-content').innerHTML = head('Procurement', 'Suppliers, purchase orders and goods received.', `<button class="btn btn-primary" id="btn-po">${U.icon('plus')} Add supplier</button>`) + `<div id="sup-table"></div>`;
    U.dataTable(document.getElementById('sup-table'), {
      title: 'Suppliers', rows: Store.DEMO.suppliers.slice(), pageSize: 8, sortKey: 'name',
      columns: [
        { key: 'name', label: 'Supplier', render: r => `<strong>${U.escapeHtml(r.name)}</strong><br><small style="color:var(--muted)">${U.escapeHtml(r.contact)} · ${U.escapeHtml(r.phone)}</small>` },
        { key: 'category', label: 'Category' }, { key: 'orders', label: 'Orders', num: true },
        { key: 'balance', label: 'Balance owed', num: true, render: r => U.money(r.balance) }, { key: 'status', label: 'Status', render: r => U.badge(r.status) }
      ]
    });
    document.getElementById('btn-po').addEventListener('click', () => {
      formModal('Add supplier', [
        { key: 'name', label: 'Supplier name', required: true },
        { key: 'contact', label: 'Contact person' },
        { key: 'phone', label: 'Phone' },
        { key: 'category', label: 'Category' }
      ], 'Add supplier', async vals => { const res = await API.createSupplier(vals); if (res && res.data) suppliersPage(); return res; });
    });
  }

  function financePage() {
    root().querySelector('#page-content').innerHTML = head('Finance & Accounting', 'Income, expenses, journals, cashbook and statements.', `<button class="btn btn-outline">${U.icon('download')} Export</button><button class="btn btn-primary">${U.icon('plus')} New journal</button>`)
      + `<div class="kpi-grid"><div class="card kpi-card"><div class="kpi-top"><span class="kpi-label">Income (Dec)</span><span class="kpi-icon teal">${U.icon('wallet')}</span></div><div class="kpi-value">${U.money(18456000)}</div><div class="kpi-foot">All branches</div></div><div class="card kpi-card"><div class="kpi-top"><span class="kpi-label">Expenses (Dec)</span><span class="kpi-icon red">${U.icon('card')}</span></div><div class="kpi-value">${U.money(11230000)}</div><div class="kpi-foot">60.8% of income</div></div><div class="card kpi-card"><div class="kpi-top"><span class="kpi-label">Net Profit</span><span class="kpi-icon">${U.icon('chart')}</span></div><div class="kpi-value">${U.money(7226000)}</div><div class="kpi-foot">Margin 39.2%</div></div></div>`
      + `<div class="card"><div class="card-header"><h2>Recent ledger entries</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>Date</th><th>Description</th><th>Account</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead><tbody>${Store.DEMO.transactions.slice(0, 6).map(t => `<tr><td>${U.escapeHtml(t.date)}</td><td>${U.escapeHtml(t.type)} — ${U.escapeHtml(t.ref)}</td><td>Sales Revenue</td><td class="num">${t.amount > 0 ? U.money(t.amount) : '—'}</td><td class="num">${t.amount < 0 ? U.money(Math.abs(t.amount)) : '—'}</td></tr>`).join('')}</tbody></table></div></div>`;
  }

  function hrPage() {
    const fallback = [
      { name: 'Funke Ade', role: 'Cashier', branch: 'Ikeja Central', status: 'active' },
      { name: 'Emeka Obi', role: 'Cashier', branch: 'Ikeja Central', status: 'active' },
      { name: 'Halima Sule', role: 'Stock Clerk', branch: 'Ikeja Central', status: 'active' },
      { name: 'Tunde Balogun', role: 'Branch Manager', branch: 'Lekki Phase 1', status: 'active' },
      { name: 'Ngozi Eze', role: 'Accountant', branch: 'Head Office', status: 'active' }
    ];
    const staff = (Store.DEMO.employees && Store.DEMO.employees.length) ? Store.DEMO.employees : fallback;
    root().querySelector('#page-content').innerHTML = head('HR & Payroll', 'Employees, attendance, leave and payroll.', `<button class="btn btn-primary" id="btn-add-emp">${U.icon('plus')} Add employee</button>`)
      + `<div class="card"><div class="card-header"><h2>Employees</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>Employee</th><th>Role</th><th>Branch</th><th>Status</th></tr></thead><tbody>${staff.map(r => `<tr><td><strong>${U.escapeHtml(r.name)}</strong></td><td>${U.escapeHtml(r.role)}</td><td>${U.escapeHtml(r.branch)}</td><td>${U.badge(r.status)}</td></tr>`).join('')}</tbody></table></div></div>`;
    document.getElementById('btn-add-emp').addEventListener('click', () => {
      formModal('Add employee', [
        { key: 'name', label: 'Full name', required: true },
        { key: 'role', label: 'Role', required: true },
        { key: 'branch', label: 'Branch' },
        { key: 'email', label: 'Email (optional)', type: 'email' }
      ], 'Add employee', async vals => { const res = await API.createEmployee(vals); if (res && res.data) hrPage(); return res; });
    });
  }

  function marketingPage() {
    const fallback = [
      { name: 'Adaeze Okafor', target: 500000, achieved: 412000, commission: 20600 },
      { name: 'Bisi Adeyemi', target: 400000, achieved: 398000, commission: 19900 },
      { name: 'Chidi Nwosu', target: 300000, achieved: 154000, commission: 7700 }
    ].map(m => Object.assign({}, m, { progress: Math.round((m.achieved / m.target) * 100) }));
    const rows = (Store.DEMO.marketers && Store.DEMO.marketers.length) ? Store.DEMO.marketers : fallback;
    root().querySelector('#page-content').innerHTML = head('Marketing & Commission', 'Marketer targets, commission rules and performance.', '')
      + `<div class="card"><div class="card-header"><h2>Marketer performance</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>Marketer</th><th class="num">Target</th><th class="num">Achieved</th><th>Progress</th><th class="num">Commission</th></tr></thead><tbody>${rows.map(r => `<tr><td><strong>${U.escapeHtml(r.name)}</strong></td><td class="num">${U.money(r.target)}</td><td class="num">${U.money(r.achieved)}</td><td><div class="progress" style="min-width:120px"><div class="progress-bar" style="width:${r.progress}%"></div></div></td><td class="num">${U.money(r.commission)}</td></tr>`).join('')}</tbody></table></div></div>`;
  }

  function manufacturingPage() {
    const fallback = [
      { id: 'BK-1230', product: 'Artisan Sourdough Loaf', planned: 120, produced: 96, status: 'processing' },
      { id: 'BK-1229', product: 'Margarine Baking Block 500g', planned: 400, produced: 400, status: 'completed' },
      { id: 'BK-1228', product: 'All-Purpose Flour 10kg (pack)', planned: 200, produced: 150, status: 'processing' }
    ];
    const batches = (Store.DEMO.batches && Store.DEMO.batches.length) ? Store.DEMO.batches : fallback;
    root().querySelector('#page-content').innerHTML = head('Manufacturing', 'Recipes, BOM, production plans, batches and costing.', `<button class="btn btn-primary" id="btn-add-batch">${U.icon('plus')} New production plan</button>`)
      + `<div class="card"><div class="card-header"><h2>Production batches</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>Batch</th><th>Product</th><th class="num">Planned</th><th class="num">Produced</th><th>Status</th></tr></thead><tbody>${batches.map(r => `<tr><td>${U.escapeHtml(r.id)}</td><td>${U.escapeHtml(r.product)}</td><td class="num">${U.num(r.planned)}</td><td class="num">${U.num(r.produced)}</td><td>${U.badge(r.status)}</td></tr>`).join('')}</tbody></table></div></div><p style="font-size:.8rem;color:var(--muted)">Material consumption and finished-goods costing are calculated server-side in production.</p>`;
    document.getElementById('btn-add-batch').addEventListener('click', () => {
      formModal('New production plan', [
        { key: 'product', label: 'Product', required: true },
        { key: 'planned', label: 'Planned quantity', type: 'number', min: 1, required: true }
      ], 'Create batch', async vals => { const res = await API.createBatch(vals); if (res && res.data) manufacturingPage(); return res; });
    });
  }

  function logisticsPage() {
    const fallback = [
      { id: 'WB-2041', customer: 'Bisi Adeyemi', route: 'Ikeja \u2192 Lekki', operator: 'Segun Adebayo', status: 'processing' },
      { id: 'WB-2040', customer: 'Ibrahim Musa', route: 'Ikeja \u2192 Yaba', operator: 'Maryam Yusuf', status: 'completed' },
      { id: 'WB-2039', customer: 'Folake Bankole', route: 'Lekki \u2192 Ajah', operator: 'Segun Adebayo', status: 'pending' }
    ];
    const deliveries = (Store.DEMO.deliveries && Store.DEMO.deliveries.length) ? Store.DEMO.deliveries : fallback;
    root().querySelector('#page-content').innerHTML = head('Logistics', 'Dispatch, waybills, tracking and proof of delivery.', `<button class="btn btn-primary" id="btn-add-del">${U.icon('plus')} New dispatch</button>`)
      + `<div class="card"><div class="card-header"><h2>Deliveries</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>Waybill</th><th>Customer</th><th>Route</th><th>Operator</th><th>Status</th></tr></thead><tbody>${deliveries.map(r => `<tr><td>${U.escapeHtml(r.id)}</td><td>${U.escapeHtml(r.customer)}</td><td>${U.escapeHtml(r.route)}</td><td>${U.escapeHtml(r.operator)}</td><td>${U.badge(r.status)}</td></tr>`).join('')}</tbody></table></div></div>`;
    document.getElementById('btn-add-del').addEventListener('click', () => {
      formModal('New dispatch', [
        { key: 'customer', label: 'Customer', required: true },
        { key: 'route', label: 'Route', required: true },
        { key: 'operator', label: 'Operator' }
      ], 'Create dispatch', async vals => { const res = await API.createDelivery(vals); if (res && res.data) logisticsPage(); return res; });
    });
  }

  function subscriptionPage() {
    root().querySelector('#page-content').innerHTML = head('Subscription', 'Your plan, billing and usage limits.', '')
      + `<div class="grid-2"><div class="card" style="padding:22px"><h2>Current plan: Growth</h2><div class="price-amount">₦120,000<small>/month</small></div><ul class="checklist"><li>${U.icon('check')}<span>5 branches · 25 users</span></li><li>${U.icon('check')}<span>All modules included</span></li><li>${U.icon('check')}<span>Renews 1 Feb 2027</span></li></ul><button class="btn btn-primary" id="btn-change">Change plan</button></div>
      <div class="card" style="padding:22px"><h2>Usage</h2><div class="sum-line"><span>Branches</span><strong>3 / 5</strong></div><div class="progress"><div class="progress-bar" style="width:60%"></div></div><div class="sum-line" style="margin-top:14px"><span>Users</span><strong>14 / 25</strong></div><div class="progress"><div class="progress-bar" style="width:56%"></div></div><div class="sum-line" style="margin-top:14px"><span>Storage</span><strong>8.2 GB / 50 GB</strong></div><div class="progress"><div class="progress-bar" style="width:16%"></div></div></div></div>`;
    document.getElementById('btn-change').addEventListener('click', () => U.toast('Demo mode: plan change is simulated.', 'warning'));
  }

  function settingsPage() {
    const s = Store.state.session;
    root().querySelector('#page-content').innerHTML = head('Settings', 'Business profile, branches, users and preferences.', '')
      + `<div class="grid-2"><div class="card" style="padding:22px"><h2>Business profile</h2><div class="field"><label for="st-biz">Business name</label><input class="input" id="st-biz" value="${U.escapeHtml(s.business)}"></div><div class="field"><label for="st-ind">Industry</label><select class="select" id="st-ind">${Object.entries(MIBOS_INDUSTRIES).map(([k, v]) => `<option value="${k}" ${k === s.industry ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div><button class="btn btn-primary" id="st-save">Save profile</button></div>
      <div class="card" style="padding:22px"><h2>Preferences</h2><div class="field"><label for="st-density">Table density</label><select class="select" id="st-density"><option value="comfortable" ${Store.state.prefs.density === 'comfortable' ? 'selected' : ''}>Comfortable</option><option value="compact" ${Store.state.prefs.density === 'compact' ? 'selected' : ''}>Compact</option></select></div><label class="checkbox-row"><input type="checkbox" id="st-collapse" ${Store.state.prefs.collapsed ? 'checked' : ''}> Collapse sidebar by default</label><p style="font-size:.8rem;color:var(--muted);margin-top:12px">Your role: <strong>${U.escapeHtml((MIBOS_ROLES[s.role] || {}).label || s.role)}</strong>. Roles are assigned by your administrator; permissions shown in the app mirror server-enforced permissions.</p></div></div>`;
    /* Workspace branches & warehouses (Phase 7) */
    const wsWrap = document.createElement('div');
    wsWrap.innerHTML = `<div class="grid-2" style="margin-top:20px">
      <div class="card" style="padding:22px"><h2>Branches</h2><div id="ws-branches"></div>
        <div style="display:flex;gap:8px;margin-top:12px"><input class="input" id="ws-branch-name" placeholder="New branch name" aria-label="New branch name"><button class="btn btn-primary" id="ws-branch-add" type="button">Add</button></div></div>
      <div class="card" style="padding:22px"><h2>Warehouses</h2><div id="ws-warehouses"></div>
        <div style="display:flex;gap:8px;margin-top:12px"><input class="input" id="ws-wh-name" placeholder="New warehouse name" aria-label="New warehouse name"><button class="btn btn-primary" id="ws-wh-add" type="button">Add</button></div></div>
    </div>
      <div class="card" style="padding:22px;margin-top:20px"><h2>Team members</h2><div id="ws-staff"></div>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><input class="input" id="ws-staff-name" placeholder="Team member name" aria-label="Team member name" style="flex:2;min-width:160px"><input class="input" id="ws-staff-role" placeholder="Role (e.g. Cashier)" aria-label="Team member role" style="flex:1;min-width:140px"><button class="btn btn-primary" id="ws-staff-add" type="button">Add</button></div></div>
    <p class="hint" id="ws-plan" style="margin-top:14px"></p>`;
    root().querySelector('#page-content').appendChild(wsWrap);

    const renderWsList = (hostId, items, removeFn, emptyText) => {
      const host = document.getElementById(hostId);
      if (!host) return;
      host.innerHTML = items.length
        ? items.map(x => { const sub = [x.address, x.role, x.email].filter(Boolean).join(' \u00b7 '); return '<div class="sum-line"><span>' + U.escapeHtml(x.name) + (sub ? '<small style="display:block;color:var(--muted)">' + U.escapeHtml(sub) + '</small>' : '') + '</span><button class="btn btn-sm btn-ghost" type="button" data-ws-remove="' + U.escapeHtml(x.name) + '" aria-label="Remove ' + U.escapeHtml(x.name) + '">' + U.icon('trash') + '</button></div>'; }).join('')
        : '<p style="color:var(--muted)">' + emptyText + '</p>';
      host.querySelectorAll('[data-ws-remove]').forEach(b => b.addEventListener('click', async () => {
        try {
          const res = await removeFn(b.getAttribute('data-ws-remove'));
          U.toast(res && res.demo ? 'Removed (demo).' : 'Removed on server.', 'success');
          refreshWorkspace();
        } catch (err) { U.toast('Remove failed: ' + err.message, 'error'); }
      }));
    };
    const refreshWorkspace = async () => {
      try {
        const res = await API.getWorkspace();
        const ws = (res && res.data) || { branches: [], warehouses: [] };
        renderWsList('ws-branches', ws.branches || [], name => API.removeBranch(name), 'No branches yet.');
        renderWsList('ws-warehouses', ws.warehouses || [], name => API.removeWarehouse(name), 'No warehouses yet.');
        renderWsList('ws-staff', ws.staff || [], name => API.removeStaff(name), 'No team members yet. Add your first team member below.');
        const planEl = document.getElementById('ws-plan');
        if (planEl) planEl.textContent = [ws.teamSize ? 'Team size: ' + ws.teamSize : '', ws.plan ? 'Plan: ' + ws.plan : ''].filter(Boolean).join(' \u00b7 ');
      } catch (err) { /* settings remain usable if workspace fetch fails */ }
    };
    const wireAdd = (inputId, btnId, addFn) => {
      const input = document.getElementById(inputId);
      document.getElementById(btnId).addEventListener('click', async () => {
        const name = input.value.trim();
        if (!name) { U.toast('Enter a name first.', 'error'); return; }
        try {
          const res = await addFn({ name });
          input.value = '';
          U.toast(res && res.demo ? 'Added (demo).' : 'Added on server.', 'success');
          refreshWorkspace();
        } catch (err) { U.toast('Add failed: ' + err.message, 'error'); }
      });
    };
    wireAdd('ws-branch-name', 'ws-branch-add', v => API.addBranch(v));
    wireAdd('ws-wh-name', 'ws-wh-add', v => API.addWarehouse(v));
    document.getElementById('ws-staff-add').addEventListener('click', async () => {
      const nameEl = document.getElementById('ws-staff-name');
      const roleEl = document.getElementById('ws-staff-role');
      const name = nameEl.value.trim();
      if (!name) { U.toast('Enter a team member name first.', 'error'); return; }
      try {
        const res = await API.addStaff({ name, role: roleEl.value.trim() || undefined });
        nameEl.value = ''; roleEl.value = '';
        U.toast(res && res.demo ? 'Added (demo).' : 'Added on server.', 'success');
        refreshWorkspace();
      } catch (err) { U.toast('Add failed: ' + err.message, 'error'); }
    });
    refreshWorkspace();

    document.getElementById('st-save').addEventListener('click', async () => {
      s.business = document.getElementById('st-biz').value.trim(); s.industry = document.getElementById('st-ind').value;
      if (MIBOS_CONFIG.liveMode) {
        try {
          const res = await API.updateProfile({ business: s.business, industry: s.industry });
          if (res && res.data) Object.assign(s, res.data);
          U.toast('Profile saved on server.', 'success');
        } catch (err) { U.toast('Save failed: ' + err.message, 'error'); return; }
      } else U.toast('Profile saved (demo).', 'success');
      Store.setSession(s); Store.setPref('industry', s.industry);
    });
    document.getElementById('st-density').addEventListener('change', e => Store.setPref('density', e.target.value));
    document.getElementById('st-collapse').addEventListener('change', e => Store.setPref('collapsed', e.target.checked));
  }

  global.ModulePages = { paymentsPage, customersPage, suppliersPage, financePage, hrPage, marketingPage, manufacturingPage, logisticsPage, subscriptionPage, settingsPage };
})(window);
