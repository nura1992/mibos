/* MANAB-IBO Application Shell & Router Registration */
(function (global) {
  'use strict';
  const U = global.UI;
  const root = () => document.getElementById('app-root');

  /* App shell: sidebar + topbar + content */
  function appShell(activeKey) {
    const s = Store.state.session;
    const roleLabel = (MIBOS_ROLES[s.role] || {}).label || s.role;
    const navHtml = MIBOS_NAV.map(sec => {
      const items = sec.items.filter(it => Store.canSeeNav(it));
      if (!items.length) return '';
      return `<div class="sidebar-section"><div class="sidebar-label">${U.escapeHtml(sec.section)}</div>${items.map(it => `<a class="nav-item ${it.key === activeKey ? 'active' : ''}" href="#/app/${it.key}">${U.icon(it.icon)}<span>${U.escapeHtml(it.label)}</span>${it.key === 'pos' ? '<span class="nav-count">POS</span>' : ''}</a>`).join('')}</div>`;
    }).join('');

    root().innerHTML = `<div class="app-shell ${Store.state.prefs.collapsed ? 'sidebar-collapsed' : ''}" id="app-shell">
      <aside class="sidebar" id="sidebar" aria-label="Application navigation">
        <div class="sidebar-brand"><a class="brand" href="#/app/dashboard"><span class="brand-mark"><img src="/icons/icon-192.png" alt="" width="72" height="72"></span><span class="brand-text">MANAB-IBO<small>Intelligent Business Operations</small></span></a></div>
        <div class="sidebar-scroll">${navHtml}</div>
        <div class="sidebar-footer"><button class="nav-item" id="btn-collapse" style="width:100%">${U.icon('chevronLeft')}<span>Collapse</span></button></div>
      </aside>
      <div class="sidebar-backdrop" id="sidebar-backdrop"></div>
      <div class="main-area">
        <header class="topbar">
          <div class="topbar-left">
            <button class="icon-btn mobile-only" id="btn-menu" aria-label="Open navigation">${U.icon('menu')}</button>
            <button class="icon-btn" id="btn-toggle" aria-label="Toggle sidebar">${U.icon('menu')}</button>
            <div class="global-search">${U.icon('search')}<input class="input" id="global-search" type="search" placeholder="Search products, customers..." aria-label="Global search"><div class="search-results" id="search-results"></div></div>
          </div>
          <div class="topbar-right">
            <span class="sync-pill" id="sync-pill">${U.icon('wifi')}<span>Online</span></span>
            <div style="position:relative"><button class="icon-btn" id="btn-notif" aria-label="Notifications">${U.icon('bell')}<span class="count">3</span></button>
              <div class="popover" id="notif-pop"><div class="popover-head">Notifications <button class="btn btn-sm btn-ghost" id="notif-clear">Clear</button></div>
              <div class="popover-item"><strong>Low stock:</strong> Vegetable Cooking Oil 5L is below reorder level.</div>
              <div class="popover-item"><strong>Payment pending:</strong> TXN-8838 awaiting confirmation.</div>
              <div class="popover-item"><strong>Sync:</strong> 2 offline sales waiting to sync.</div></div></div>
            <div class="user-menu"><button class="user-trigger" id="user-trigger"><span class="avatar">${U.escapeHtml(U.initials(s.name))}</span><span><strong>${U.escapeHtml(s.name)}</strong><small>${U.escapeHtml(roleLabel)}</small></span>${U.icon('chevronDown')}</button>
              <div class="popover" id="user-pop"><div class="popover-head">${U.escapeHtml(s.business)}</div>
              <div class="popover-item"><a href="#/app/settings">Settings</a></div><div class="popover-item"><a href="#/app/subscription">Subscription</a></div>
              <div class="popover-item"><button class="btn btn-sm btn-ghost" id="btn-logout" style="color:var(--danger)">${U.icon('logout')} Sign out</button></div></div></div>
          </div>
        </header>
        <main class="page-content" id="page-content" tabindex="-1"></main>
      </div>
    </div>`;

    const shell = document.getElementById('app-shell');
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    document.getElementById('btn-toggle').addEventListener('click', () => { shell.classList.toggle('sidebar-collapsed'); Store.setPref('collapsed', shell.classList.contains('sidebar-collapsed')); });
    document.getElementById('btn-collapse').addEventListener('click', () => { shell.classList.toggle('sidebar-collapsed'); Store.setPref('collapsed', shell.classList.contains('sidebar-collapsed')); });
    document.getElementById('btn-menu').addEventListener('click', () => { sidebar.classList.add('open'); backdrop.classList.add('show'); });
    backdrop.addEventListener('click', () => { sidebar.classList.remove('open'); backdrop.classList.remove('show'); });
    sidebar.querySelectorAll('.nav-item').forEach(a => a.addEventListener('click', () => { sidebar.classList.remove('open'); backdrop.classList.remove('show'); }));

    const notifPop = document.getElementById('notif-pop'), userPop = document.getElementById('user-pop');
    document.getElementById('btn-notif').addEventListener('click', e => { e.stopPropagation(); notifPop.classList.toggle('open'); userPop.classList.remove('open'); });
    document.getElementById('user-trigger').addEventListener('click', e => { e.stopPropagation(); userPop.classList.toggle('open'); notifPop.classList.remove('open'); });
    document.addEventListener('click', () => { notifPop.classList.remove('open'); userPop.classList.remove('open'); });
    document.getElementById('notif-clear').addEventListener('click', () => { notifPop.querySelectorAll('.popover-item').forEach(el => el.remove()); U.toast('Notifications cleared.', 'success'); });
    document.getElementById('btn-logout').addEventListener('click', async () => { await API.logout(); U.toast('Signed out.', 'success'); Router.go('/login'); });

    const searchInput = document.getElementById('global-search'), results = document.getElementById('search-results');
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim().toLowerCase();
      if (!q) { results.classList.remove('open'); results.innerHTML = ''; return; }
      const hits = Store.DEMO.products.filter(p => (p.name + ' ' + p.sku + ' ' + p.brand).toLowerCase().includes(q)).slice(0, 5);
      results.innerHTML = hits.length ? hits.map(p => `<button class="search-result" data-goto="products"><span class="avatar">${U.escapeHtml(U.initials(p.name))}</span><span><strong>${U.escapeHtml(p.name)}</strong><small>${U.escapeHtml(p.sku)} · ${U.money(p.price)}</small></span></button>`).join('') : `<div class="popover-item">No results for “${U.escapeHtml(q)}”</div>`;
      results.classList.add('open');
      results.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => { Router.go('/app/products'); results.classList.remove('open'); }));
    });

    updateSyncPill();
    Offline.onChange(() => updateSyncPill());
  }

  async function updateSyncPill() {
    const pill = document.getElementById('sync-pill');
    if (!pill) return;
    const st = await Offline.status();
    pill.className = 'sync-pill' + (!st.online ? ' offline' : st.pendingCount ? ' pending' : '');
    pill.innerHTML = U.icon(st.online ? 'wifi' : 'wifiOff') + `<span>${st.online ? (st.pendingCount ? st.pendingCount + ' pending sync' : 'Online') : 'Offline'}</span>`;
  }

  /* Guards */
  const requireAuth = () => { if (!Store.state.session) { Router.go('/login'); return false; } return true; };
  const requireRole = allowed => () => {
    if (!requireAuth()) return false;
    if (allowed !== '*' && !allowed.includes(Store.state.session.role)) { U.toast('You do not have access to this area.', 'error'); Router.go('/app/dashboard'); return false; }
    return true;
  };
  const navRoles = key => {
    for (const sec of MIBOS_NAV) { const it = sec.items.find(i => i.key === key); if (it) return it.roles; }
    return '*';
  };

  function appRoute(key, renderFn) {
    Router.register(new RegExp('^/app/' + key + '$'), async () => {
      appShell(key);
      if (MIBOS_CONFIG.liveMode && Store.state.session && !API._hydrated) {
        try { await API.hydrate(); } catch (e) { U.toast('Could not load server data: ' + e.message, 'warning'); }
      }
      renderFn();
    }, requireRole(navRoles(key)));
  }

  /* Public routes */
  Router.register(/^\/$/, () => PublicPages.home());
  Router.register(/^\/features$/, () => PublicPages.featuresPage());
  Router.register(/^\/solutions$/, () => PublicPages.solutionsPage());
  Router.register(/^\/solutions\/([a-z]+)$/, p => PublicPages.solutionDetail(p));
  Router.register(/^\/pricing$/, () => PublicPages.pricingPage());
  Router.register(/^\/faq$/, () => PublicPages.faqPage());
  Router.register(/^\/contact$/, () => PublicPages.contactPage());
  Router.register(/^\/about$/, () => PublicPages.about());
  Router.register(/^\/privacy$/, () => PublicPages.privacy());
  Router.register(/^\/terms$/, () => PublicPages.terms());
  Router.register(/^\/security$/, () => PublicPages.security());
  Router.register(/^\/partners$/, () => PublicPages.partners());
  Router.register(/^\/careers$/, () => PublicPages.careers());
  Router.register(/^\/press$/, () => PublicPages.press());
  Router.register(/^\/blog$/, () => PublicPages.blog());
  Router.register(/^\/help$/, () => PublicPages.help());
  Router.register(/^\/status$/, () => PublicPages.status());

  /* Auth routes */
  Router.register(/^\/login$/, () => AuthPages.loginPage());
  Router.register(/^\/register$/, () => AuthPages.registerPage());
  Router.register(/^\/forgot-password$/, () => AuthPages.forgotPage());
  Router.register(/^\/reset-password$/, () => AuthPages.resetPage());
  Router.register(/^\/onboarding$/, () => AuthPages.onboardingPage(), requireAuth);

  /* App routes */
  appRoute('dashboard', () => DashboardPages.render((MIBOS_ROLES[Store.state.session.role] || {}).dashboard || 'owner'));
  appRoute('pos', () => PosPages.render());
  appRoute('payments', () => ModulePages.paymentsPage());
  appRoute('products', () => InventoryPages.productsPage());
  appRoute('inventory', () => InventoryPages.inventoryPage());
  appRoute('customers', () => ModulePages.customersPage());
  appRoute('suppliers', () => ModulePages.suppliersPage());
  appRoute('finance', () => ModulePages.financePage());
  appRoute('hr', () => ModulePages.hrPage());
  appRoute('marketing', () => ModulePages.marketingPage());
  appRoute('manufacturing', () => ModulePages.manufacturingPage());
  appRoute('logistics', () => ModulePages.logisticsPage());
  appRoute('reports', () => ReportPages.reportsPage());
  appRoute('subscription', () => ModulePages.subscriptionPage());
  appRoute('settings', () => ModulePages.settingsPage());

  /* Boot immediately when the shell root exists. Optional third-party assets
     must never prevent the login cards from rendering offline. */
  function boot() {
    Offline.init();
    if (MIBOS_CONFIG.liveMode) { API.initCsrf(); if (Store.state.session) API.me(); }
    Router.resolve();
  }
  if (document.readyState === 'loading' && !document.getElementById('app-root')) {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})(window);
