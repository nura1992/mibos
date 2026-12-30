/* MANAB-IBO Dashboards (13 role layouts + six industry Branch Manager layouts) */
(function (global) {
  'use strict';
  const U = global.UI;
  const root = () => document.getElementById('app-root');

  function kpi(label, value, icon, tone, foot) {
    return `<div class="card kpi-card"><div class="kpi-top"><span class="kpi-label">${label}</span><span class="kpi-icon ${tone || ''}">${U.icon(icon)}</span></div><div class="kpi-value">${value}</div><div class="kpi-foot">${foot || ''}</div></div>`;
  }
  function txnTable(rows) {
    return `<div class="card"><div class="card-header"><h2>Recent transactions</h2><a class="btn btn-sm btn-outline" href="#/app/payments">View all</a></div><div class="table-wrap"><table class="table"><thead><tr><th>Reference</th><th>Date</th><th>Customer</th><th>Branch</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>${rows.map(t => `<tr><td>${U.escapeHtml(t.ref)}</td><td>${U.escapeHtml(t.date)}</td><td>${U.escapeHtml(t.customer)}</td><td>${U.escapeHtml(t.branch)}</td><td class="num">${U.money(t.amount)}</td><td>${U.badge(t.status)}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  function branchTable(rows) {
    return `<div class="card"><div class="card-header"><h2>Branch performance</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>Branch</th><th class="num">Sales</th><th class="num">Transactions</th><th>Target</th></tr></thead><tbody>${rows.map(b => `<tr><td>${U.escapeHtml(b.name)}</td><td class="num">${U.money(b.sales)}</td><td class="num">${U.num(b.transactions)}</td><td><div class="progress" style="min-width:110px"><div class="progress-bar" style="width:${b.target}%"></div></div></td></tr>`).join('')}</tbody></table></div></div>`;
  }
  function chartCard(id, title) { return `<div class="card"><div class="card-header"><h2>${title}</h2>${MIBOS_CONFIG.liveMode ? '' : '<span class="demo-tag">Demo data</span>'}</div><div class="chart-box"><canvas id="${id}" aria-label="${title}"></canvas></div></div>`; }
  function tableCard(title, headers, rows, linkHref, linkLabel) {
    return `<div class="card"><div class="card-header"><h2>${title}</h2>${linkHref ? `<a class="btn btn-sm btn-outline" href="${linkHref}">${linkLabel || 'View all'}</a>` : (MIBOS_CONFIG.liveMode ? '' : '<span class="demo-tag">Demo data</span>')}</div><div class="table-wrap"><table class="table"><thead><tr>${headers.map((h, i) => `<th${h.num ? ' class="num"' : ''}>${h.label}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${headers[i].num ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  }
  function quickCard(links) {
    return `<div class="card"><div class="card-header"><h2>Quick actions</h2>${MIBOS_CONFIG.liveMode ? '' : '<span class="demo-tag">Demo data</span>'}</div><div style="display:flex;gap:10px;flex-wrap:wrap;padding:16px">${links.map(l => `<a class="btn ${l.primary ? 'btn-primary' : 'btn-outline'}" href="${l.href}">${U.icon(l.icon)} ${l.label}</a>`).join('')}</div></div>`;
  }

  /* Collection cards use demo terminal fixtures in demo mode. Live mode never
     invents terminal names: it summarizes recorded payments and identifies
     records whose backend response does not contain a terminal ID. */
  function collectionTotals(rows) {
    const groups = new Map();
    (rows || []).forEach(row => {
      const method = String(row.method || row.payment || '').toLowerCase();
      if (!method) return;
      const isCash = method === 'cash';
      const isPos = method === 'card' || method === 'pos terminal';
      if (!isCash && !isPos) return;
      const terminal = String(row.posTerminal || row.terminal || row.terminalId || 'Unassigned terminal');
      if (!groups.has(terminal)) groups.set(terminal, { id: terminal, name: terminal, branch: row.branch || '', cash: 0, pos: 0, pending: 0, pendingPos: 0, posTransactions: 0 });
      const group = groups.get(terminal);
      const amount = Number(row.amount) || 0;
      const pending = String(row.status || '').toLowerCase().includes('pending');
      if (isCash) {
        if (pending) group.pending += amount; else group.cash += amount;
      }
      if (isPos) {
        group.posTransactions++;
        if (pending) group.pendingPos += amount; else group.pos += amount;
      }
    });
    const all = [...groups.values()];
    const terminals = all.filter(group => group.posTransactions > 0);
    const sum = key => all.reduce((total, group) => total + group[key], 0);
    return {
      cash: sum('cash'), pos: sum('pos'), pending: sum('pending'), pendingPos: sum('pendingPos'), transactions: sum('posTransactions'), terminals,
      note: terminals.some(group => group.id === 'Unassigned terminal') ? 'Some payment records do not include a POS terminal ID.' : ''
    };
  }

  function demoCollections(branch) {
    const fixtures = (Store.DEMO.posTerminals || []).filter(terminal => terminal.branch === branch);
    if (fixtures.length) {
      const terminals = fixtures.map(terminal => Object.assign({}, terminal, { pendingPos: terminal.pendingPos || 0, posTransactions: terminal.transactions || 0 }));
      const sum = key => terminals.reduce((total, terminal) => total + (Number(terminal[key]) || 0), 0);
      return { cash: sum('cash'), pos: sum('pos'), pending: sum('pending'), pendingPos: sum('pendingPos'), transactions: sum('transactions'), terminals, note: '' };
    }
    return collectionTotals((Store.DEMO.transactions || []).filter(row => row.branch === branch).map(row => Object.assign({}, row, { method: row.payment, terminal: row.posTerminal || 'Unassigned terminal' })));
  }

  function liveCollections(branch) {
    const transactions = (Store.DEMO.transactions || []).filter(row => row.branch === branch).map(row => Object.assign({}, row, { method: row.payment }));
    const payments = (Store.DEMO.payments || []).filter(row => row.branch === branch).map(row => Object.assign({}, row));
    const refMatches = new Map();
    const keyMatches = new Map();
    const addMatch = (map, key, index) => {
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(index);
    };
    const paymentKey = row => [row.date || row.createdAt || '', row.branch || '', String(row.method || '').toLowerCase(), Number(row.amount) || 0].join('|');
    payments.forEach((row, index) => {
      addMatch(refMatches, String(row.ref || ''), index);
      addMatch(keyMatches, paymentKey(row), index);
    });
    const usedPayments = new Set();
    const takeMatch = matches => (matches || []).find(index => !usedPayments.has(index));
    const rows = payments.slice();
    transactions.forEach(row => {
      const ref = String(row.ref || row.id || '');
      let match = takeMatch(refMatches.get(ref));
      if (match === undefined) match = takeMatch(keyMatches.get(paymentKey(row)));
      if (match === undefined) rows.push(row);
      else usedPayments.add(match);
    });
    return collectionTotals(rows);
  }

  function collectionSnapshot(session) {
    return MIBOS_CONFIG.liveMode ? liveCollections(session.branch) : demoCollections(session.branch);
  }

  function collectionCards(snapshot, branch) {
    const demoTag = MIBOS_CONFIG.liveMode ? '' : '<span class="demo-tag">Demo data</span>';
    const terminalRows = snapshot.terminals.length ? snapshot.terminals.map((terminal, index) => {
      const count = terminal.posTransactions !== undefined ? terminal.posTransactions : terminal.transactions;
      const detailId = `pos-terminal-detail-${index}`;
      const pending = (Number(terminal.pending) || 0) + (Number(terminal.pendingPos) || 0);
      return `<div class="pos-terminal-item"><button type="button" class="pos-terminal-row" data-terminal-toggle aria-expanded="false" aria-controls="${detailId}"><span class="terminal-identity"><strong>${U.escapeHtml(terminal.name)}</strong><small>${U.escapeHtml(terminal.branch || branch)} · ${U.num(count || 0)} POS transaction(s)</small></span><span class="terminal-collection"><strong>${U.money(terminal.pos)}</strong><small>POS collection · Cash ${U.money(terminal.cash)}</small></span>${U.icon('chevronDown')}</button><div class="pos-terminal-details" id="${detailId}" hidden><span>Pending cash</span><strong>${U.money(terminal.pending)}</strong><span>Pending POS</span><strong>${U.money(terminal.pendingPos)}</strong><span>Total pending</span><strong>${U.money(pending)}</strong></div></div>`;
    }).join('') : `<p class="collection-empty">No POS terminal collections recorded for ${U.escapeHtml(branch)}.</p>`;
    return `<div class="collection-grid">
      <div class="card collection-card cash-collection-card" id="cash-collection-card" data-collection-card="cash">
        <div class="card-header collection-card-header"><div class="collection-card-title"><span class="kpi-icon teal">${U.icon('wallet')}</span><div><h2>Cash Collection</h2><p>${U.escapeHtml(branch)}</p></div></div><div class="collection-card-actions">${demoTag}</div></div>
        <div class="collection-card-body"><span class="collection-amount">${U.money(snapshot.cash)}</span><span class="collection-caption">Confirmed cash collected</span><div class="sum-line"><span>Pending cash</span><strong>${U.money(snapshot.pending)}</strong></div></div>
      </div>
      <div class="card collection-card pos-collection-card" id="pos-collection-card" data-collection-card="pos">
        <div class="card-header collection-card-header"><div class="collection-card-title"><span class="kpi-icon teal">${U.icon('cart')}</span><div><h2>POS Collection</h2><p>${U.escapeHtml(branch)}</p></div></div><div class="collection-card-actions">${demoTag}<button type="button" class="btn btn-sm btn-outline" id="pos-collection-toggle" data-pos-collection-toggle aria-expanded="false" aria-controls="pos-terminal-list"><span data-toggle-label>View terminals</span>${U.icon('chevronDown')}</button></div></div>
        <div class="collection-card-body"><span class="collection-amount">${U.money(snapshot.pos)}</span><span class="collection-caption">Confirmed POS collection · ${U.num(snapshot.transactions)} transaction(s)${snapshot.pendingPos ? ` · ${U.money(snapshot.pendingPos)} pending` : ''}</span></div>
        <div class="pos-terminal-list" id="pos-terminal-list" hidden>${terminalRows}</div>
        ${snapshot.note ? `<p class="collection-note">${U.escapeHtml(snapshot.note)}</p>` : ''}
      </div>
    </div>`;
  }

  function bindCollectionToggle() {
    const toggle = root().querySelector('[data-pos-collection-toggle]');
    if (!toggle) return;
    const list = root().querySelector('#pos-terminal-list');
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!expanded));
      if (list) list.hidden = expanded;
      const label = toggle.querySelector('[data-toggle-label]');
      if (label) label.textContent = expanded ? 'View terminals' : 'Hide terminals';
    });
    root().querySelectorAll('[data-terminal-toggle]').forEach(button => {
      button.addEventListener('click', () => {
        const expanded = button.getAttribute('aria-expanded') === 'true';
        const details = root().querySelector('#' + button.getAttribute('aria-controls'));
        button.setAttribute('aria-expanded', String(!expanded));
        if (details) details.hidden = expanded;
      });
    });
  }

  const PRIMARY_ACTIONS = {
    owner: ['#/app/pos', 'New sale', 'plus', 'btn btn-primary'],
    director: ['#/app/reports', 'View reports', 'chart', 'btn btn-primary'],
    branch_manager: ['#/app/pos', 'New sale', 'plus', 'btn btn-primary'],
    cashier: ['#/app/pos', 'Open POS', 'cart', 'btn btn-primary'],
    accountant: ['#/app/finance', 'Open finance', 'wallet', 'btn btn-primary'],
    inventory: ['#/app/inventory', 'Open inventory', 'layers', 'btn btn-primary'],
    warehouse: ['#/app/inventory', 'Open inventory', 'layers', 'btn btn-primary'],
    procurement: ['#/app/suppliers', 'Open procurement', 'truck', 'btn btn-primary'],
    marketer: ['#/app/customers', 'Find customer', 'users', 'btn btn-primary'],
    production: ['#/app/manufacturing', 'Open production', 'factory', 'btn btn-primary'],
    logistics: ['#/app/logistics', 'Open logistics', 'route', 'btn btn-primary'],
    auditor: ['#/app/reports', 'View reports', 'chart', 'btn btn-primary'],
    super_admin: ['#/app/settings', 'Platform settings', 'settings', 'btn btn-primary']
  };

  const INDUSTRY_BRANCH_DASHBOARDS = {
    supermarket: {
      trendTitle: 'Retail sales — last 7 days', operationTitle: 'Retail floor & team', operationHref: '#/app/pos', operationLabel: 'Open POS',
      kpis: [
        ['Branch Sales Today', U.money(512300), 'store', 'teal', '__branch__'],
        ['Transactions', '186', 'cart', '', 'Target 200'],
        ['Cash in Drawer', U.money(96400), 'wallet', '', 'Shift A'],
        ['Approvals Pending', '3', 'check', 'amber', 'Requires review']
      ],
      operationRows: [['Team on shift', 'Funke Ade · Emeka Obi · Halima Sule', 'users'], ['POS terminals', '2 demo terminals', 'cart'], ['Low-stock products', '6', 'alert']]
    },
    bakery: {
      trendTitle: 'Bakery sales — last 7 days', operationTitle: 'Bakery production & materials', operationHref: '#/app/manufacturing', operationLabel: 'Open production',
      kpis: [
        ['Daily Baked Output', '1,240', 'factory', 'teal', 'Units today'],
        ['Production Batches', '4', 'layers', '', '2 processing'],
        ['Raw Material Waste', '2.1%', 'alert', 'amber', 'Within tolerance'],
        ['Approvals Pending', '3', 'check', '', 'Requires review']
      ],
      operationRows: [['Daily production', '4 batches', 'factory'], ['Recipes & BOM', '12 recipes', 'layers'], ['Raw material stock', '6 alerts', 'alert']]
    },
    wholesale: {
      trendTitle: 'Wholesale orders — last 7 days', operationTitle: 'Orders, credit & dispatch', operationHref: '#/app/logistics', operationLabel: 'Open dispatch',
      kpis: [
        ['Orders Today', '86', 'truck', 'teal', 'Bulk orders'],
        ['Order Value', U.money(1284000), 'wallet', '', 'Today'],
        ['Customer Credit', U.money(306800), 'clock', 'amber', 'Outstanding'],
        ['Dispatches Pending', '5', 'route', '', 'Awaiting dispatch']
      ],
      operationRows: [['Bulk price tiers', '3 tiers', 'layers'], ['Customer credit', U.money(306800), 'clock'], ['Delivery dispatch', '5 pending', 'route']]
    },
    boutique: {
      trendTitle: 'Boutique sales — last 7 days', operationTitle: 'Styles, variants & returns', operationHref: '#/app/products', operationLabel: 'Open catalogue',
      kpis: [
        ['Styles Sold Today', '64', 'box', 'teal', 'Fashion styles'],
        ['Size & Colour Variants', '128', 'layers', '', 'Across catalogue'],
        ['Returns', '4', 'refresh', 'amber', 'This week'],
        ['Loyalty Sales', U.money(184500), 'wallet', '', 'Loyalty customers']
      ],
      operationRows: [['Size & colour variants', '128 styles', 'layers'], ['Product imagery', '86 styles', 'box'], ['Loyalty & returns', '4 returns', 'refresh']]
    },
    factory: {
      trendTitle: 'Factory output — last 7 days', operationTitle: 'Production, materials & costing', operationHref: '#/app/manufacturing', operationLabel: 'Open manufacturing',
      kpis: [
        ['Production Orders', '18', 'factory', 'teal', 'On the floor'],
        ['Output vs Plan', '94%', 'chart', '', 'This week'],
        ['Materials Consumed', U.money(842000), 'layers', 'amber', 'Raw materials'],
        ['Finished-Goods Cost', U.money(1120000), 'wallet', '', 'Recorded output']
      ],
      operationRows: [['Raw materials', '14 items', 'layers'], ['Production planning', '6 plans', 'factory'], ['Finished-goods costing', '94%', 'chart']]
    },
    pharmacy: {
      trendTitle: 'Pharmacy dispensing — last 7 days', operationTitle: 'Batch, expiry & controlled items', operationHref: '#/app/inventory', operationLabel: 'Open inventory',
      kpis: [
        ['Dispense Today', '148', 'cart', 'teal', 'Medicines dispensed'],
        ['Batch Stock Items', '1,284', 'box', '', 'Catalogue items'],
        ['Expiry Alerts', '6', 'alert', 'amber', 'Check batches'],
        ['Controlled Items', '3', 'shield', '', 'Require controls']
      ],
      operationRows: [['Batch & expiry tracking', '6 alerts', 'clock'], ['Controlled-item controls', '3 items', 'shield'], ['Expiry alerts', '6 due', 'alert']]
    }
  };

  function operationCard(title, rows, href, label, demo) {
    return `<div class="card industry-operation-card"><div class="card-header"><h2>${U.escapeHtml(title)}</h2>${demo ? '<span class="demo-tag">Demo data</span>' : ''}</div><div class="industry-operation-list">${rows.map(row => `<div class="industry-operation-row"><span class="kpi-icon">${U.icon(row[2])}</span><span>${U.escapeHtml(row[0])}</span><strong>${U.escapeHtml(row[1])}</strong></div>`).join('')}</div><div class="card-footer"><a class="btn btn-outline btn-sm" href="${href}">${U.escapeHtml(label)}</a></div></div>`;
  }

  function branchManagerDemoBody(session) {
    const industry = MIBOS_INDUSTRIES[session.industry] ? session.industry : 'supermarket';
    const config = INDUSTRY_BRANCH_DASHBOARDS[industry];
    const snapshot = collectionSnapshot(session);
    const kpis = config.kpis.map(item => kpi(item[0], item[1], item[2], item[3], item[4] === '__branch__' ? session.branch : item[4])).join('');
    return `<div class="kpi-grid">${kpis}</div>${collectionCards(snapshot, session.branch)}<div class="grid-2">${chartCard('ch-sales', config.trendTitle)}${operationCard(config.operationTitle, config.operationRows, config.operationHref, config.operationLabel, true)}</div>${txnTable(Store.DEMO.transactions.slice(0, 5))}`;
  }

  function liveBranchManagerBody(session, st, pendingKpi) {
    const industry = MIBOS_INDUSTRIES[session.industry] ? session.industry : 'supermarket';
    const config = INDUSTRY_BRANCH_DASHBOARDS[industry];
    const branchTransactions = st.txns.filter(row => row.branch === session.branch);
    const useAll = !branchTransactions.length;
    const scoped = useAll ? st.txns : branchTransactions;
    const salesTotal = scoped.reduce((total, row) => total + (Number(row.amount) || 0), 0);
    const average = scoped.length ? salesTotal / scoped.length : 0;
    const batches = Store.DEMO.batches || [];
    const produced = batches.reduce((total, batch) => total + (Number(batch.produced) || 0), 0);
    const expiryAlerts = (Store.DEMO.products || []).filter(product => product.expiry && new Date(product.expiry) <= new Date()).length;
    const salesKpi = kpi(industry === 'supermarket' ? 'Branch Sales (Recorded)' : 'Recorded Sales', U.money(salesTotal), 'wallet', 'teal', useAll ? 'All-branch total' : session.branch);
    const transactionKpi = kpi(industry === 'supermarket' ? 'Branch Transactions' : 'Transactions', U.num(scoped.length), 'cart', '', useAll ? 'All branches' : session.branch);
    let kpis;
    let operationRows;
    let operationHref = config.operationHref;
    let operationLabel = config.operationLabel;
    if (industry === 'bakery' || industry === 'factory') {
      kpis = [salesKpi, kpi('Production Batches', U.num(batches.length), 'factory', '', 'Workspace records'), kpi('Produced Units', U.num(produced), 'layers', '', 'Across recorded batches'), pendingKpi];
      operationRows = [['Production batches', U.num(batches.length), 'factory'], ['Produced units', U.num(produced), 'layers'], ['Stock items', U.num(st.skuCount), 'box']];
      operationHref = '#/app/manufacturing'; operationLabel = 'Open manufacturing';
    } else if (industry === 'wholesale') {
      kpis = [salesKpi, kpi('Customer Receivables', U.money(st.receivables), 'clock', 'amber', 'Customer balances'), kpi('Supplier Orders', U.num(st.ordersTotal), 'truck', '', 'Open purchase orders'), pendingKpi];
      operationRows = [['Customer receivables', U.money(st.receivables), 'clock'], ['Supplier orders', U.num(st.ordersTotal), 'truck'], ['Deliveries', U.num((Store.DEMO.deliveries || []).length), 'route']];
      operationHref = '#/app/logistics'; operationLabel = 'Open dispatch';
    } else if (industry === 'boutique') {
      kpis = [salesKpi, kpi('Customers', U.num(st.custs.length), 'users', '', 'Customer records'), kpi('Low-Stock Styles', U.num(st.lowStock), 'alert', 'amber', 'Reorder advised'), pendingKpi];
      operationRows = [['Customers', U.num(st.custs.length), 'users'], ['Low-stock styles', U.num(st.lowStock), 'alert'], ['Product catalogue', U.num(st.skuCount), 'box']];
      operationHref = '#/app/products'; operationLabel = 'Open catalogue';
    } else if (industry === 'pharmacy') {
      kpis = [salesKpi, kpi('Batch Stock Items', U.num(st.skuCount), 'box', '', 'Catalogue records'), kpi('Expiry Alerts', U.num(expiryAlerts), 'alert', 'amber', 'Check batch expiry'), pendingKpi];
      operationRows = [['Batch stock items', U.num(st.skuCount), 'box'], ['Expiry alerts', U.num(expiryAlerts), 'clock'], ['Low-stock items', U.num(st.lowStock), 'alert']];
      operationHref = '#/app/inventory'; operationLabel = 'Open inventory';
    } else {
      kpis = [salesKpi, transactionKpi, kpi('Average Basket', U.money(average), 'wallet', '', 'Per transaction'), pendingKpi];
      const employees = Store.DEMO.employees || [];
      operationRows = [['Team on shift', U.num(employees.length) + ' staff', 'users'], ['POS terminals', U.num(collectionSnapshot(session).terminals.length), 'cart'], ['Low-stock products', U.num(st.lowStock), 'alert']];
    }
    const snapshot = collectionSnapshot(session);
    return `<div class="kpi-grid">${kpis.join('')}</div>${collectionCards(snapshot, session.branch)}<div class="grid-2">${chartCard('ch-sales', config.trendTitle + ' — recorded')}${operationCard(config.operationTitle, operationRows, operationHref, operationLabel, false)}</div>${txnTable(st.txns.slice(0, 5))}`;
  }

  async function render(kind) {
    const s = Store.state.session;
    const roleLabel = (MIBOS_ROLES[s.role] || {}).label || s.role;
    const ind = Store.industry();
    const act = PRIMARY_ACTIONS[kind] || PRIMARY_ACTIONS.owner;
    const head = `<div class="page-head"><div><h1>Welcome back, ${U.escapeHtml(s.name.split(' ')[0])}</h1><p>${U.escapeHtml(roleLabel)} · ${U.escapeHtml(s.business)} · ${U.escapeHtml(ind.label)}</p></div><div class="page-actions"><button class="btn btn-outline" data-export>${U.icon('download')} Export</button><a class="${act[3] || 'btn btn-primary'}" href="${act[0]}">${U.icon(act[2])} ${act[1]}</a></div></div>${U.demoBanner('Dashboard figures are illustrative development samples for the ' + U.escapeHtml(roleLabel) + ' demo account.')}`;

    let pendingCount = 0;
    if (MIBOS_CONFIG.liveMode) { try { pendingCount = (await Offline.pendingSales()).length; } catch (e) { pendingCount = 0; } }

    let body = '';
    if (MIBOS_CONFIG.liveMode) { body = liveBody(kind, s, pendingCount); } else if (kind === 'owner') {
      body = `<div class="kpi-grid">${kpi("Today's Sales", U.money(842500), 'wallet', 'teal', '<span class="trend-up">▲ 12.4%</span> vs yesterday')}${kpi('Transactions', '318', 'cart', '', '<span class="trend-up">▲ 8.1%</span> this week')}${kpi('Gross Profit', U.money(286400), 'chart', 'teal', 'Margin 34.0%')}${kpi('Low-Stock Items', '6', 'alert', 'amber', 'Needs attention')}${kpi('Pending Sync', '2', 'cloud', '', 'Offline queue')}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Sales — last 7 days')}${chartCard('ch-branch', 'Sales by branch')}</div>${branchTable(Store.DEMO.branchPerformance)}${txnTable(Store.DEMO.transactions.slice(0, 5))}`;
    } else if (kind === 'director') {
      body = `<div class="kpi-grid">${kpi('Group Sales (Today)', U.money(4770800), 'wallet', 'teal', '<span class="trend-up">▲ 9.3%</span> vs yesterday')}${kpi('Gross Margin', '34.0%', 'chart', 'teal', 'Group-wide')}${kpi('Branch Target', '81%', 'store', '', 'December')}${kpi('Approvals Awaiting', '5', 'check', 'amber', 'Requires your review')}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Group sales — last 7 days')}<div class="card"><div class="card-header"><h2>Approvals queue</h2><span class="demo-tag">Demo data</span></div><div style="padding:16px;display:grid;gap:10px"><div class="sum-line"><span>Branch budgets</span><strong>${U.money(1200000)} pending</strong></div><div class="sum-line"><span>Discount approvals</span><strong>3 requests</strong></div><div class="sum-line"><span>Supplier contracts</span><strong>2 awaiting signature</strong></div><a class="btn btn-outline" href="#/app/finance">Review in finance</a></div></div></div>${branchTable(Store.DEMO.branchPerformance)}${txnTable(Store.DEMO.transactions.slice(0, 5))}`;
    } else if (kind === 'branch_manager') {
      body = branchManagerDemoBody(s);
    } else if (kind === 'cashier') {
      body = `<div class="kpi-grid">${kpi('My Sales Today', U.money(184500), 'cart', 'teal', '42 transactions')}${kpi('Average Basket', U.money(4392), 'wallet', '', 'Across all sales')}${kpi('Pending Sync', '2', 'cloud', 'amber', 'Will sync when online')}${kpi('Shift Target', '78%', 'chart', '', '₦236,000 goal')}</div>
      <div class="card"><div class="card-header"><h2>Quick actions</h2></div><div style="display:flex;gap:10px;flex-wrap:wrap;padding:16px"><a class="btn btn-primary" href="#/app/pos">Open POS</a><a class="btn btn-outline" href="#/app/customers">Find customer</a><a class="btn btn-outline" href="#/app/products">Check stock</a></div></div>${txnTable(Store.DEMO.transactions.slice(0, 4))}`;
    } else if (kind === 'accountant') {
      body = `<div class="kpi-grid">${kpi('Income (Dec)', U.money(18456000), 'wallet', 'teal', '<span class="trend-up">▲ 6.2%</span> MoM')}${kpi('Expenses (Dec)', U.money(11230000), 'card', 'red', '60.8% of income')}${kpi('Receivables', U.money(306800), 'clock', 'amber', '12 invoices open')}${kpi('Payables', U.money(669000), 'truck', '', '4 suppliers owed')}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Income vs expenses — 7 days')}<div class="card"><div class="card-header"><h2>Reconciliation</h2></div><div style="padding:16px;display:grid;gap:10px"><div class="sum-line"><span>Moniepoint</span><strong>${U.money(842500)}</strong></div><div class="sum-line"><span>Paystack</span><strong>${U.money(472000)}</strong></div><div class="sum-line"><span>Flutterwave</span><strong>${U.money(231000)}</strong></div><div class="sum-line"><span>Cash</span><strong>${U.money(318000)}</strong></div><a class="btn btn-outline" href="#/app/finance">Open finance</a></div></div></div>${txnTable(Store.DEMO.transactions.slice(0, 5))}`;
    } else if (kind === 'warehouse') {
      body = `<div class="kpi-grid">${kpi('Bin Occupancy', '68%', 'layers', 'teal', 'Across 4 warehouses')}${kpi('Received Today', '14', 'box', '', 'Goods-received notes')}${kpi('Transfers Pending', '3', 'route', 'amber', 'Awaiting dispatch')}${kpi('Low Stock', '6', 'alert', 'red', 'Reorder advised')}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Stock movement — 7 days')}${tableCard('Warehouses', [{ label: 'Warehouse' }, { label: 'Branch' }, { label: 'Type' }, { label: 'Bins', num: true }, { label: 'Status' }], Store.DEMO.warehouses.map(w => [`<strong>${U.escapeHtml(w.name)}</strong>`, U.escapeHtml(w.branch), U.escapeHtml(w.type), `<span class="num">${w.bins}</span>`, U.badge(w.status)]), '#/app/inventory', 'Open inventory')}</div>
      ${quickCard([{ href: '#/app/inventory', label: 'Receive stock', icon: 'plus', primary: true }, { href: '#/app/logistics', label: 'Dispatch & transfers', icon: 'route' }, { href: '#/app/products', label: 'Browse catalog', icon: 'box' }])}`;
    } else if (kind === 'procurement') {
      body = `<div class="kpi-grid">${kpi('Open Purchase Orders', '9', 'truck', 'teal', '3 due this week')}${kpi('PO Value (Month)', U.money(6840000), 'wallet', '', 'All suppliers')}${kpi('Pending GRN', '2', 'clock', 'amber', 'Awaiting warehouse check')}${kpi('Active Suppliers', '8', 'users', '', 'Across all categories')}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Procurement spend — last 7 days')}${tableCard('Top suppliers', [{ label: 'Supplier' }, { label: 'Orders', num: true }, { label: 'Balance owed', num: true }, { label: 'Status' }], Store.DEMO.suppliers.slice(0, 4).map(x => [`<strong>${U.escapeHtml(x.name)}</strong>`, `<span class="num">${x.orders}</span>`, `<span class="num">${U.money(x.balance)}</span>`, U.badge(x.status)]), '#/app/suppliers', 'Open procurement')}</div>
      ${quickCard([{ href: '#/app/suppliers', label: 'New purchase order', icon: 'plus', primary: true }, { href: '#/app/inventory', label: 'Check stock levels', icon: 'layers' }, { href: '#/app/payments', label: 'Supplier payments', icon: 'card' }])}`;
    } else if (kind === 'marketer') {
      body = `<div class="kpi-grid">${kpi('My Target (Dec)', U.money(500000), 'chart', '', 'Personal target')}${kpi('Achieved', U.money(412000), 'wallet', 'teal', '82% of target')}${kpi('Commission Due', U.money(20600), 'megaphone', 'amber', 'Payable at month-end')}${kpi('New Customers', '17', 'users', '', 'This month')}</div>
      <div class="card" style="margin-bottom:20px"><div class="card-header"><h2>Monthly target progress</h2><span class="demo-tag">Demo data</span></div><div style="padding:16px"><div class="progress"><div class="progress-bar" style="width:82%"></div></div><div class="sum-line" style="margin-top:10px"><span>${U.money(412000)} achieved</span><strong>82% of ${U.money(500000)}</strong></div></div></div>
      <div class="grid-2">${chartCard('ch-sales', 'My sales — last 7 days')}${quickCard([{ href: '#/app/customers', label: 'Customers / CRM', icon: 'users', primary: true }, { href: '#/app/marketing', label: 'Commission details', icon: 'megaphone' }, { href: '#/app/reports', label: 'My reports', icon: 'chart' }])}</div>`;
    } else if (kind === 'production') {
      body = `<div class="kpi-grid">${kpi('Batches Running', '4', 'factory', 'teal', 'On the floor now')}${kpi('Output vs Plan', '94%', 'chart', '', 'This week')}${kpi('Material Wastage', '2.1%', 'alert', 'amber', 'Within tolerance')}${kpi('Completed Today', '3', 'check', '', 'Batches finished')}</div>
      ${tableCard('Production batches', [{ label: 'Batch' }, { label: 'Product' }, { label: 'Planned', num: true }, { label: 'Produced', num: true }, { label: 'Status' }], [['BK-1230', 'Artisan Sourdough Loaf', '120', '96', U.badge('processing')], ['BK-1229', 'Margarine Baking Block 500g', '400', '400', U.badge('completed')], ['BK-1228', 'All-Purpose Flour 10kg (pack)', '200', '150', U.badge('processing')]].map(r => [r[0], `<strong>${r[1]}</strong>`, `<span class="num">${r[2]}</span>`, `<span class="num">${r[3]}</span>`, r[4]]), '#/app/manufacturing', 'Open manufacturing')}
      <div class="grid-2" style="margin-top:20px">${chartCard('ch-sales', 'Output — last 7 days')}${quickCard([{ href: '#/app/manufacturing', label: 'New production plan', icon: 'factory', primary: true }, { href: '#/app/inventory', label: 'Material stock', icon: 'layers' }])}</div>`;
    } else if (kind === 'logistics') {
      body = `<div class="kpi-grid">${kpi('Deliveries Today', '12', 'truck', 'teal', 'Scheduled')}${kpi('In Transit', '4', 'route', 'amber', 'On the road')}${kpi('Completed', '7', 'check', '', 'Proof of delivery captured')}${kpi('Delivery Issues', '1', 'alert', 'red', 'Customer unreachable')}</div>
      ${tableCard("Today's waybills", [{ label: 'Waybill' }, { label: 'Customer' }, { label: 'Route' }, { label: 'Operator' }, { label: 'Status' }], [['WB-2041', 'Bisi Adeyemi', 'Ikeja → Lekki', 'Segun Adebayo', U.badge('processing')], ['WB-2040', 'Ibrahim Musa', 'Ikeja → Yaba', 'Maryam Yusuf', U.badge('completed')], ['WB-2039', 'Folake Bankole', 'Lekki → Ajah', 'Segun Adebayo', U.badge('pending')]].map(r => [r[0], `<strong>${r[1]}</strong>`, r[2], r[3], r[4]]), '#/app/logistics', 'Open logistics')}
      <div class="grid-2" style="margin-top:20px">${chartCard('ch-sales', 'Deliveries — last 7 days')}${quickCard([{ href: '#/app/logistics', label: 'New dispatch', icon: 'plus', primary: true }, { href: '#/app/inventory', label: 'Stock to dispatch', icon: 'box' }])}</div>`;
    } else if (kind === 'auditor') {
      body = `<div class="alert alert-info" style="margin-bottom:16px">${U.icon('shield')}<div><strong>Read-only audit access.</strong> Auditors can inspect records and reports but cannot post journals, edit stock or change settings.</div></div>
      <div class="kpi-grid">${kpi('Transactions Reviewed', '1,248', 'check', 'teal', 'December')}${kpi('Exceptions Found', '3', 'alert', 'amber', 'Under review')}${kpi('Open Audit Items', '5', 'clock', '', 'Awaiting evidence')}${kpi('Reconciliation Variance', U.money(12400), 'wallet', 'red', 'Payments vs ledger')}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Income vs expenses — 7 days')}${tableCard('Audit flags', [{ label: 'Date' }, { label: 'Area' }, { label: 'Severity' }], [['2026-12-28', 'POS refunds without supervisor PIN', U.badge('out_of_stock', 'High')], ['2026-12-27', 'Stock adjustment > ₦50,000', U.badge('pending', 'Medium')], ['2026-12-26', 'Cash drawer variance at Yaba', U.badge('pending', 'Medium')]].map(r => [r[0], `<strong>${r[1]}</strong>`, r[2]]), '#/app/reports', 'Open reports')}</div>
      ${txnTable(Store.DEMO.transactions.slice(0, 5))}`;
    } else if (kind === 'super_admin') {
      body = `<div class="kpi-grid">${kpi('Tenant Businesses', '128', 'store', 'teal', 'On the platform')}${kpi('Active Users', '1,942', 'users', '', 'Last 30 days')}${kpi('Platform Uptime', '99.98%', 'chart', 'teal', 'Last 90 days')}${kpi('Support Tickets', '7', 'alert', 'amber', '2 high priority')}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Platform activity — last 7 days')}${tableCard('Recent business sign-ups', [{ label: 'Business' }, { label: 'Plan' }, { label: 'Status' }], [['FreshMart Supermarkets', 'Growth', U.badge('active')], ['Grace Pharmacy Ltd', 'Starter', U.badge('active')], ['Golden Crust Bakery', 'Growth', U.badge('pending')]].map(r => [`<strong>${r[0]}</strong>`, r[1], r[2]]), '#/app/subscription', 'Open subscription')}</div>
      ${quickCard([{ href: '#/app/settings', label: 'Platform settings', icon: 'settings', primary: true }, { href: '#/app/subscription', label: 'Plans & billing', icon: 'crown' }, { href: '#/app/reports', label: 'Platform reports', icon: 'chart' }])}`;
    } else {
      /* inventory */
      body = `<div class="kpi-grid">${kpi('Total SKUs', '1,284', 'box', '', 'Across 4 warehouses')}${kpi('Stock Value', U.money(18420000), 'layers', 'teal', 'At cost')}${kpi('Low Stock', '6', 'alert', 'amber', 'Reorder advised')}${kpi('Expiring Soon', '3', 'clock', 'red', 'Within 30 days')}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Stock movement — 7 days')}<div class="card"><div class="card-header"><h2>Low-stock alerts</h2><a class="btn btn-sm btn-outline" href="#/app/inventory">View all</a></div><div class="table-wrap"><table class="table"><thead><tr><th>Product</th><th class="num">Stock</th><th class="num">Reorder</th><th>Status</th></tr></thead><tbody>${Store.DEMO.products.filter(p => p.status !== 'active').map(p => `<tr><td>${U.escapeHtml(p.name)}</td><td class="num">${p.stock}</td><td class="num">${p.reorder}</td><td>${U.badge(p.status)}</td></tr>`).join('')}</tbody></table></div></div></div>`;
    }
    root().querySelector('#page-content').innerHTML = head + body;
    bindCollectionToggle();
    const trend = Store.DEMO.salesTrend;
    if (kind !== 'cashier') U.chart(document.getElementById('ch-sales'), 'line', { labels: trend.labels, datasets: [{ label: 'Sales (₦)', data: trend.values, borderColor: '#0F9D8A', backgroundColor: 'rgba(15,157,138,.12)', fill: true, tension: .35, pointRadius: 3 }] }, { plugins: { legend: { display: false } } });
    if (kind === 'owner') U.chart(document.getElementById('ch-branch'), 'doughnut', { labels: Store.DEMO.branchPerformance.map(b => b.name), datasets: [{ data: Store.DEMO.branchPerformance.map(b => b.sales), backgroundColor: ['#0F9D8A', '#10243A', '#D99024'] }] });
    const exp = root().querySelector('[data-export]');
    if (exp) exp.addEventListener('click', () => {
      if (!MIBOS_CONFIG.liveMode) { U.toast('Demo mode: export is simulated.', 'warning'); return; }
      const esc = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const csv = 'Reference,Date,Customer,Branch,Amount,Status\n'
        + (Store.DEMO.transactions || []).map(x => [x.ref, x.date, x.customer, x.branch, x.amount, x.status].map(esc).join(',')).join('\n');
      try {
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        const a = document.createElement('a');
        a.href = url; a.download = 'transactions-export.csv';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        U.toast('Transaction export downloaded.', 'success');
      } catch (e) { U.toast('Export unavailable in this browser.', 'warning'); }
    });
  }

  /* Live-mode dashboards (Phase 9): KPIs computed from server-hydrated
     Store.DEMO data (transactions/products/payments/customers/suppliers/
     employees/marketers/batches/deliveries). No fabricated figures:
     every number traces to a record the backend returned. Demo mode
     keeps the illustrative sample bodies above. */
  function liveStats() {
    const txns = Store.DEMO.transactions || [];
    const prods = Store.DEMO.products || [];
    const pays = Store.DEMO.payments || [];
    const custs = Store.DEMO.customers || [];
    const sups = Store.DEMO.suppliers || [];
    const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
    const salesTotal = sum(txns, x => x.amount);
    return {
      txns: txns, prods: prods, pays: pays, custs: custs, sups: sups,
      salesTotal: salesTotal, txnCount: txns.length,
      avgBasket: txns.length ? salesTotal / txns.length : 0,
      lowStock: prods.filter(x => x.status !== 'active').length,
      skuCount: prods.length,
      stockValue: sum(prods, x => (x.stock || 0) * (x.price || 0)),
      paymentsTotal: sum(pays, x => x.amount),
      receivables: sum(custs, x => x.debt),
      payables: sum(sups, x => x.balance),
      ordersTotal: sum(sups, x => x.orders)
    };
  }

  function liveBody(kind, s, pendingCount) {
    const st = liveStats();
    const money = U.money;
    const pendingKpi = kpi('Pending Sync', U.num(pendingCount), 'cloud', pendingCount ? 'amber' : '', pendingCount ? 'Will sync when online' : 'Queue clear');
    const paymentRows = st.pays.slice(0, 5).map(x => [U.escapeHtml(x.id), U.escapeHtml(x.provider), '<span class="num">' + money(x.amount) + '</span>', U.badge(x.status)]);
    const recentPayments = tableCard('Recent payments', [{ label: 'Reference' }, { label: 'Provider' }, { label: 'Amount', num: true }, { label: 'Status' }], paymentRows, '#/app/payments', 'Open payments');

    if (kind === 'owner') {
      return `<div class="kpi-grid">${kpi('Recorded Sales', money(st.salesTotal), 'wallet', 'teal', U.num(st.txnCount) + ' transactions on record')}${kpi('Transactions', U.num(st.txnCount), 'cart', '', 'All branches')}${kpi('Average Basket', money(st.avgBasket), 'chart', '', 'Per transaction')}${kpi('Low-Stock Items', U.num(st.lowStock), 'alert', 'amber', 'Needs attention')}${pendingKpi}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Sales — recorded trend')}${chartCard('ch-branch', 'Sales by branch')}</div>${branchTable(Store.DEMO.branchPerformance || [])}${txnTable(st.txns.slice(0, 5))}`;
    }
    if (kind === 'director') {
      const attention = '<div class="sum-line"><span>Low-stock items</span><strong>' + U.num(st.lowStock) + '</strong></div>'
        + '<div class="sum-line"><span>Supplier payables</span><strong>' + money(st.payables) + '</strong></div>'
        + '<div class="sum-line"><span>Customer receivables</span><strong>' + money(st.receivables) + '</strong></div>'
        + '<a class="btn btn-outline" href="#/app/reports">Open reports</a>';
      return `<div class="kpi-grid">${kpi('Group Sales (Recorded)', money(st.salesTotal), 'wallet', 'teal', U.num(st.txnCount) + ' transactions')}${kpi('Transactions', U.num(st.txnCount), 'cart', '', 'All branches')}${kpi('Low-Stock Items', U.num(st.lowStock), 'alert', 'amber', 'Reorder advised')}${pendingKpi}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Group sales — recorded trend')}<div class="card"><div class="card-header"><h2>Attention needed</h2></div><div style="padding:16px;display:grid;gap:10px">${attention}</div></div></div>${branchTable(Store.DEMO.branchPerformance || [])}${txnTable(st.txns.slice(0, 5))}`;
    }
    if (kind === 'branch_manager') return liveBranchManagerBody(s, st, pendingKpi);
    if (kind === 'cashier') {
      return `<div class="kpi-grid">${kpi('Recorded Sales', money(st.salesTotal), 'cart', 'teal', U.num(st.txnCount) + ' transactions')}${kpi('Transactions', U.num(st.txnCount), 'cart', '', 'All branches')}${kpi('Average Basket', money(st.avgBasket), 'wallet', '', 'Per transaction')}${pendingKpi}</div>
      <div class="card"><div class="card-header"><h2>Quick actions</h2></div><div style="display:flex;gap:10px;flex-wrap:wrap;padding:16px"><a class="btn btn-primary" href="#/app/pos">Open POS</a><a class="btn btn-outline" href="#/app/customers">Find customer</a><a class="btn btn-outline" href="#/app/products">Check stock</a></div></div>${txnTable(st.txns.slice(0, 4))}`;
    }
    if (kind === 'accountant') {
      const byProv = {};
      st.pays.forEach(x => { byProv[x.provider] = (byProv[x.provider] || 0) + (Number(x.amount) || 0); });
      const provRows = Object.keys(byProv).map(name => '<div class="sum-line"><span>' + U.escapeHtml(name) + '</span><strong>' + money(byProv[name]) + '</strong></div>').join('')
        || '<p style="color:var(--muted)">No payments recorded yet.</p>';
      const owing = st.custs.filter(x => (Number(x.debt) || 0) > 0).length;
      return `<div class="kpi-grid">${kpi('Payments Received', money(st.paymentsTotal), 'wallet', 'teal', U.num(st.pays.length) + ' payments on record')}${kpi('Receivables', money(st.receivables), 'clock', 'amber', U.num(owing) + ' customer(s) owing')}${kpi('Payables', money(st.payables), 'truck', '', U.num(st.sups.length) + ' suppliers')}${pendingKpi}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Payments — recorded trend')}<div class="card"><div class="card-header"><h2>Reconciliation</h2></div><div style="padding:16px;display:grid;gap:10px">${provRows}<a class="btn btn-outline" href="#/app/finance">Open finance</a></div></div></div>${txnTable(st.txns.slice(0, 5))}`;
    }
    if (kind === 'warehouse') {
      return `<div class="kpi-grid">${kpi('Stock Value', money(st.stockValue), 'layers', 'teal', U.num(st.skuCount) + ' SKUs on catalogue')}${kpi('Low-Stock Items', U.num(st.lowStock), 'alert', 'red', 'Reorder advised')}${kpi('Warehouses', U.num((Store.DEMO.warehouses || []).length), 'store', '', 'In this workspace')}${pendingKpi}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Stock movement — recorded trend')}${tableCard('Warehouses', [{ label: 'Warehouse' }, { label: 'Branch' }, { label: 'Type' }, { label: 'Bins', num: true }, { label: 'Status' }], (Store.DEMO.warehouses || []).map(w => ['<strong>' + U.escapeHtml(w.name) + '</strong>', U.escapeHtml(w.branch), U.escapeHtml(w.type), '<span class="num">' + U.num(w.bins) + '</span>', U.badge(w.status)]), '#/app/inventory', 'Open inventory')}</div>
      ${quickCard([{ href: '#/app/inventory', label: 'Receive stock', icon: 'plus', primary: true }, { href: '#/app/logistics', label: 'Dispatch & transfers', icon: 'route' }, { href: '#/app/products', label: 'Browse catalog', icon: 'box' }])}`;
    }
    if (kind === 'procurement') {
      return `<div class="kpi-grid">${kpi('Active Suppliers', U.num(st.sups.length), 'truck', 'teal', 'On the supplier list')}${kpi('Supplier Payables', money(st.payables), 'wallet', '', 'Balances owed')}${kpi('Recorded Orders', U.num(st.ordersTotal), 'box', '', 'Across all suppliers')}${kpi('Low-Stock Items', U.num(st.lowStock), 'alert', 'amber', 'Reorder advised')}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Procurement — recorded trend')}${tableCard('Top suppliers', [{ label: 'Supplier' }, { label: 'Orders', num: true }, { label: 'Balance owed', num: true }, { label: 'Status' }], st.sups.slice(0, 4).map(x => ['<strong>' + U.escapeHtml(x.name) + '</strong>', '<span class="num">' + U.num(x.orders) + '</span>', '<span class="num">' + money(x.balance) + '</span>', U.badge(x.status)]), '#/app/suppliers', 'Open procurement')}</div>
      ${quickCard([{ href: '#/app/suppliers', label: 'New purchase order', icon: 'plus', primary: true }, { href: '#/app/inventory', label: 'Check stock levels', icon: 'layers' }, { href: '#/app/payments', label: 'Supplier payments', icon: 'card' }])}`;
    }
    if (kind === 'marketer') {
      const mk = (Store.DEMO.marketers || []).find(x => x.name === s.name) || (Store.DEMO.marketers || [])[0] || { target: 0, achieved: 0, commission: 0, progress: 0 };
      return `<div class="kpi-grid">${kpi('My Target', money(mk.target), 'chart', '', 'Personal target')}${kpi('Achieved', money(mk.achieved), 'wallet', 'teal', U.num(mk.progress || 0) + '% of target')}${kpi('Commission Due', money(mk.commission), 'megaphone', 'amber', 'Payable at month-end')}${kpi('Recorded Sales', money(st.salesTotal), 'cart', '', 'All marketers')}</div>
      <div class="card" style="margin-bottom:20px"><div class="card-header"><h2>Monthly target progress</h2></div><div style="padding:16px"><div class="progress"><div class="progress-bar" style="width:${U.num(mk.progress || 0)}%"></div></div><div class="sum-line" style="margin-top:10px"><span>${money(mk.achieved)} achieved</span><strong>${U.num(mk.progress || 0)}% of ${money(mk.target)}</strong></div></div></div>
      <div class="grid-2">${chartCard('ch-sales', 'My sales — recorded trend')}${quickCard([{ href: '#/app/customers', label: 'Customers / CRM', icon: 'users', primary: true }, { href: '#/app/marketing', label: 'Commission details', icon: 'megaphone' }, { href: '#/app/reports', label: 'My reports', icon: 'chart' }])}</div>`;
    }
    if (kind === 'production') {
      const batches = Store.DEMO.batches || [];
      const running = batches.filter(x => x.status === 'processing').length;
      const completed = batches.filter(x => x.status === 'completed').length;
      const planned = batches.reduce((a, x) => a + (Number(x.planned) || 0), 0);
      const produced = batches.reduce((a, x) => a + (Number(x.produced) || 0), 0);
      return `<div class="kpi-grid">${kpi('Batches Running', U.num(running), 'factory', 'teal', 'On the floor now')}${kpi('Batches Completed', U.num(completed), 'check', '', 'Finished')}${kpi('Planned Units', U.num(planned), 'box', '', 'Across recorded batches')}${kpi('Produced Units', U.num(produced), 'chart', '', 'Across recorded batches')}</div>
      ${tableCard('Production batches', [{ label: 'Batch' }, { label: 'Product' }, { label: 'Planned', num: true }, { label: 'Produced', num: true }, { label: 'Status' }], batches.map(b => [U.escapeHtml(b.id), '<strong>' + U.escapeHtml(b.product) + '</strong>', '<span class="num">' + U.num(b.planned) + '</span>', '<span class="num">' + U.num(b.produced) + '</span>', U.badge(b.status)]), '#/app/manufacturing', 'Open manufacturing')}
      <div class="grid-2" style="margin-top:20px">${chartCard('ch-sales', 'Output — recorded trend')}${quickCard([{ href: '#/app/manufacturing', label: 'New production plan', icon: 'factory', primary: true }, { href: '#/app/inventory', label: 'Material stock', icon: 'layers' }])}</div>`;
    }
    if (kind === 'logistics') {
      const deliveries = Store.DEMO.deliveries || [];
      const inTransit = deliveries.filter(x => x.status === 'processing').length;
      const done = deliveries.filter(x => x.status === 'completed').length;
      const pendingD = deliveries.filter(x => x.status === 'pending').length;
      return `<div class="kpi-grid">${kpi('Deliveries on Record', U.num(deliveries.length), 'truck', 'teal', 'All waybills')}${kpi('In Transit', U.num(inTransit), 'route', 'amber', 'On the road')}${kpi('Completed', U.num(done), 'check', '', 'Proof of delivery captured')}${kpi('Pending', U.num(pendingD), 'clock', '', 'Awaiting dispatch')}</div>
      ${tableCard("Today's waybills", [{ label: 'Waybill' }, { label: 'Customer' }, { label: 'Route' }, { label: 'Operator' }, { label: 'Status' }], deliveries.map(d => [U.escapeHtml(d.id), '<strong>' + U.escapeHtml(d.customer) + '</strong>', U.escapeHtml(d.route), U.escapeHtml(d.operator), U.badge(d.status)]), '#/app/logistics', 'Open logistics')}
      <div class="grid-2" style="margin-top:20px">${chartCard('ch-sales', 'Deliveries — recorded trend')}${quickCard([{ href: '#/app/logistics', label: 'New dispatch', icon: 'plus', primary: true }, { href: '#/app/inventory', label: 'Stock to dispatch', icon: 'box' }])}</div>`;
    }
    if (kind === 'auditor') {
      return `<div class="alert alert-info" style="margin-bottom:16px">${U.icon('shield')}<div><strong>Read-only audit access.</strong> Auditors can inspect records and reports but cannot post journals, edit stock or change settings.</div></div>
      <div class="kpi-grid">${kpi('Transactions on Record', U.num(st.txnCount), 'check', 'teal', 'All recorded sales')}${kpi('Payments Recorded', U.num(st.pays.length), 'wallet', '', 'Across all providers')}${kpi('Low-Stock Items', U.num(st.lowStock), 'alert', 'amber', 'For review')}${pendingKpi}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Recorded sales trend')}${recentPayments}</div>${txnTable(st.txns.slice(0, 5))}`;
    }
    if (kind === 'super_admin') {
      return `<div class="kpi-grid">${kpi('Catalogue Items', U.num(st.skuCount), 'store', 'teal', 'In this tenant catalogue')}${kpi('Transactions on Record', U.num(st.txnCount), 'cart', '', 'Recorded sales')}${kpi('Customers', U.num(st.custs.length), 'users', '', 'On the customer list')}${kpi('Suppliers', U.num(st.sups.length), 'truck', '', 'On the supplier list')}</div>
      <div class="grid-2">${chartCard('ch-sales', 'Recorded sales trend')}${recentPayments}</div>${txnTable(st.txns.slice(0, 5))}`;
    }
    /* inventory controller (default kind) */
    const lowRows = st.prods.filter(x => x.status !== 'active').map(x => `<tr><td>${U.escapeHtml(x.name)}</td><td class="num">${U.num(x.stock)}</td><td class="num">${U.num(x.reorder)}</td><td>${U.badge(x.status)}</td></tr>`).join('')
      || '<tr><td colspan="4" style="color:var(--muted)">No low-stock items.</td></tr>';
    return `<div class="kpi-grid">${kpi('Total SKUs', U.num(st.skuCount), 'box', '', 'Across ' + U.num((Store.DEMO.warehouses || []).length) + ' warehouses')}${kpi('Stock Value', money(st.stockValue), 'layers', 'teal', 'At sell price')}${kpi('Low Stock', U.num(st.lowStock), 'alert', 'amber', 'Reorder advised')}${pendingKpi}</div>
    <div class="grid-2">${chartCard('ch-sales', 'Stock movement — recorded trend')}<div class="card"><div class="card-header"><h2>Low-stock alerts</h2><a class="btn btn-sm btn-outline" href="#/app/inventory">View all</a></div><div class="table-wrap"><table class="table"><thead><tr><th>Product</th><th class="num">Stock</th><th class="num">Reorder</th><th>Status</th></tr></thead><tbody>${lowRows}</tbody></table></div></div></div>`;
  }

  global.DashboardPages = { render };
})(window);
