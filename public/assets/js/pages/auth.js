/* MANAB-IBO Auth & Onboarding */
(function (global) {
  'use strict';
  const U = global.UI;
  const root = () => document.getElementById('app-root');
  const indOptions = Object.entries(MIBOS_INDUSTRIES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  const roleOptions = Object.entries(MIBOS_ROLES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');

  function shell(title, subtitle, formHtml, footerHtml) {
    root().innerHTML = `<div class="auth-shell">
      <aside class="auth-aside"><a class="brand" href="#/" style="color:#fff"><span class="brand-mark"><img src="/icons/icon-192.png" alt="" width="72" height="72"></span><span class="brand-text">MANAB-IBO<small>Intelligent Business Operations</small></span></a>
        <div><h2 style="color:#fff;font-size:1.6rem;margin-bottom:10px">${U.escapeHtml(title)}</h2><p style="color:#B9CADC">${U.escapeHtml(subtitle)}</p>
        <ul class="checklist" style="margin-top:20px">${['Multi-branch operations','Offline POS with sync','Role-based access for your whole team'].map(x => `<li style="color:#D7E3EF">${U.icon('check')}<span>${x}</span></li>`).join('')}</ul></div>
        <p style="font-size:.75rem;color:#728CA6">${MIBOS_CONFIG.liveMode ? 'Connected to the MANAB-IBO server — sign-in and password resets are handled server-side.' : 'Demo build — authentication runs against the labelled development adapter until the backend is connected.'}<br>Powered by Manab Technologies</p></aside>
      <main class="auth-panel" id="main-root"><div class="auth-card">${formHtml}<div class="auth-foot">${footerHtml}</div></div></main>
    </div>`;
  }

  const DASHBOARD_LABELS = { owner: 'Owner dashboard', director: 'Director dashboard', branch_manager: 'Branch dashboard', cashier: 'Cashier dashboard', accountant: 'Accountant dashboard', inventory: 'Inventory dashboard', warehouse: 'Warehouse dashboard', procurement: 'Procurement dashboard', marketer: 'Marketer dashboard', production: 'Production dashboard', logistics: 'Delivery dashboard', auditor: 'Auditor dashboard', super_admin: 'Platform dashboard' };

  /* Presentation copy for the dashboard-selection cards. Authentication and
     account data remain in config.js; this only describes each role's workspace. */
  const CARD_COPY = {
    owner: { title: 'Owner — Consolidated', description: 'Group-level P&L, branch compare, approvals, cash & risks. Sees every module.', features: ['Consolidated P&L & branch leaderboard', 'Branch create & hierarchy', 'Approvals queue (no self-approve)'] },
    director: { title: 'Director — Group oversight', description: 'Monitor group performance, review approvals and compare branch results.', features: ['Group sales & profit visibility', 'Approval and exception review', 'Branch performance comparisons'] },
    branch_manager: { title: 'Branch Manager — Branch operations', description: 'Run the branch day to day with sales, stock, staff and approvals in one place.', features: ['Branch sales & stock overview', 'POS and inventory tools', 'Team and approval workflows'] },
    cashier: { title: 'Cashier — Sales desk', description: 'Process sales and find customers without access to back-office modules.', features: ['Fast POS checkout', 'Customer lookup', 'Pending sync visibility'] },
    accountant: { title: 'Accountant — Finance & reconciliation', description: 'Work with income, expenses, payables and financial reports.', features: ['Income & expense tracking', 'Reconciliation workspace', 'Financial report generation'] },
    inventory_controller: { title: 'Inventory Controller — Stock control', description: 'Manage products, stock movements and procurement visibility.', features: ['Product catalog management', 'Stock adjustments & counts', 'Procurement visibility'] },
    warehouse_manager: { title: 'Warehouse Manager — Warehouse operations', description: 'Coordinate warehouse stock, bins and delivery movement.', features: ['Warehouse & bin oversight', 'Stock transfers and counts', 'Delivery visibility'] },
    procurement_officer: { title: 'Procurement Officer — Buying & suppliers', description: 'Manage suppliers, purchase orders and goods receiving.', features: ['Supplier management', 'Purchase order workflows', 'Goods received notes'] },
    marketer: { title: 'Marketer — Marketing & customers', description: 'Build customer relationships and track marketing targets and commissions.', features: ['Customer & CRM tools', 'Marketing targets & commissions', 'Campaign performance'] },
    production_manager: { title: 'Production Manager — Production floor', description: 'Track production batches, materials and output against plan.', features: ['Production batch tracking', 'Material & recipe visibility', 'Output versus plan'] },
    delivery_operator: { title: 'Delivery Operator — Logistics', description: 'Manage deliveries, waybills and dispatch status.', features: ['Delivery & waybill tracking', 'Dispatch management', 'Route status updates'] },
    auditor: { title: 'Auditor — Read-only audit', description: 'Review transactions, exceptions and audit flags without editing records.', features: ['Read-only transaction review', 'Exception & audit flags', 'Financial report access'] },
    super_admin: { title: 'Platform Admin — Super administration', description: 'Manage tenant businesses, platform users and system support.', features: ['Tenant business management', 'Platform user administration', 'Uptime & support tickets'] }
  };
  const MANAGER_CARD_COPY = {
    supermarket: { title: 'Retail & Supermarket — Branch Manager', description: 'Run retail sales, cash and POS collections, stock and branch team operations.', features: ['Cash & POS collection tracking', 'Retail sales and stock overview', 'Branch team and approvals'] },
    bakery: { title: 'Bakery — Branch Manager', description: 'Coordinate bakery production, raw materials, branch sales and daily output.', features: ['Daily production batches', 'Recipes and raw-material costing', 'Bakery sales collection'] },
    wholesale: { title: 'Wholesale & Distribution — Branch Manager', description: 'Manage bulk orders, customer credit, supplier buying and delivery dispatch.', features: ['Bulk order visibility', 'Customer credit limits', 'Distribution dispatch'] },
    boutique: { title: 'Boutique & Fashion — Branch Manager', description: 'Oversee fashion styles, size and colour variants, returns and loyalty sales.', features: ['Size & colour variants', 'Product imagery and stock', 'Loyalty and returns'] },
    factory: { title: 'Factory & Manufacturing — Branch Manager', description: 'Coordinate production plans, material consumption and finished-goods costing.', features: ['Production planning', 'Raw material consumption', 'Finished-goods costing'] },
    pharmacy: { title: 'Pharmacy & Chemist — Branch Manager', description: 'Manage medicine dispensing, batch expiry, controlled items and pharmacy collections.', features: ['Batch & expiry tracking', 'Controlled-item controls', 'Pharmacy sales collection'] }
  };
  const MODULE_LABELS = { dashboard: 'Dashboard', pos: 'POS Terminal', payments: 'Payments', products: 'Products', inventory: 'Inventory', customers: 'Customers', suppliers: 'Suppliers', finance: 'Finance', hr: 'HR & Payroll', marketing: 'Marketing', manufacturing: 'Manufacturing', logistics: 'Logistics', reports: 'Reports', subscription: 'Subscription', settings: 'Settings' };
  const ROLE_ICONS = { owner: 'grid', director: 'chart', branch_manager: 'store', cashier: 'cart', accountant: 'wallet', inventory_controller: 'layers', warehouse_manager: 'box', procurement_officer: 'truck', marketer: 'megaphone', production_manager: 'factory', delivery_operator: 'route', auditor: 'shield', super_admin: 'settings' };

  function modulesForRole(roleKey) {
    const items = MIBOS_NAV.reduce((all, section) => all.concat(section.items), []);
    const seen = new Set();
    const allowed = [];
    for (const item of items) {
      if ((item.roles === '*' || item.roles.includes(roleKey)) && !seen.has(item.key)) {
        seen.add(item.key);
        allowed.push(item);
      }
    }
    return allowed.map(item => MODULE_LABELS[item.key] || item.label);
  }

  function copyForAccount(account) {
    if (account.role === 'branch_manager') return MANAGER_CARD_COPY[account.industry] || MANAGER_CARD_COPY.supermarket;
    const role = MIBOS_ROLES[account.role] || {};
    return CARD_COPY[account.role] || { title: `${role.label || account.role} — Dashboard`, description: `Open the ${role.label || account.role} workspace for ${account.branch}.`, features: ['Role-specific dashboard', 'Assigned modules only', 'Demo account access'] };
  }

  function loginPage() {
    const demoPasswordAttributes = MIBOS_CONFIG.liveMode ? '' : 'inputmode="numeric" minlength="6" pattern="[0-9]{6}" maxlength="6"';
    const cards = MIBOS_DEMO_ACCOUNTS.map(a => {
      const role = MIBOS_ROLES[a.role] || {};
      const copy = copyForAccount(a);
      const modules = modulesForRole(a.role);
      const visibleModules = modules.slice(0, 6);
      const allAccess = (role.permissions || []).includes('*');
      const shortRole = role.label || a.role;
      return `<button type="button" class="demo-account" data-role="${U.escapeHtml(a.role)}" data-email="${U.escapeHtml(a.email)}" data-industry="${U.escapeHtml(a.industry || '')}" title="Sign in to ${U.escapeHtml(DASHBOARD_LABELS[role.dashboard] || 'dashboard')}" aria-label="Sign in as ${U.escapeHtml(a.name)}">
        <span class="demo-account-top"><span class="demo-account-icon">${U.icon(ROLE_ICONS[a.role] || 'grid')}</span><span class="demo-account-badges"><span class="badge badge-neutral">${allAccess ? 'All access' : 'Role access'}</span><span class="badge badge-neutral">${allAccess ? 'All plans' : 'Demo plan'}</span></span></span>
        <span class="demo-account-title">${U.escapeHtml(copy.title)}</span>
        <span class="demo-account-description">${U.escapeHtml(copy.description)}</span>
        <span class="demo-account-features">${copy.features.map(feature => `<span class="demo-account-feature"><span class="demo-feature-dot"></span><span>${U.escapeHtml(feature)}</span></span>`).join('')}</span>
        <span class="demo-account-modules">${visibleModules.map(label => `<span class="demo-module-pill">${U.escapeHtml(label)}</span>`).join('')}${modules.length > visibleModules.length ? `<span class="demo-module-pill demo-module-more">+${modules.length - visibleModules.length} modules</span>` : ''}</span>
        <span class="demo-account-footer"><span class="demo-account-credentials"><span class="demo-account-email">${U.icon('mail')}<span class="sr-only">Email: </span>${U.escapeHtml(a.email)}</span><span class="demo-account-meta">${U.escapeHtml(shortRole)} • ${U.escapeHtml(a.name)} • ${U.escapeHtml(a.branch)} • ${U.escapeHtml(a.business)}</span><span class="demo-account-password">Password: <code>${U.escapeHtml(a.password)}</code></span></span><span class="demo-account-signin">Sign in <span aria-hidden="true">→</span></span></span>
      </button>`;
    }).join('');
    root().innerHTML = `<div class="demo-login-page">
      <main class="demo-login-container" id="main-root">
        <header class="demo-login-header">
          <div class="demo-login-heading"><span class="demo-login-eye">${U.icon('eye')}</span><h1>Choose a dashboard to sign in</h1></div>
          <span class="demo-auto-login">Click any card → auto login</span>
        </header>
        <p class="demo-login-intro">Each card is a demo account. Email shown is the login. Password is always <code>${U.escapeHtml(MIBOS_DEMO_PASSWORD)}</code>. You land on that dashboard and see only its modules.</p>
        <div class="demo-login-toolbar"><input class="input" id="demo-search" type="search" placeholder="Filter by name, role, branch or email..." aria-label="Filter demo accounts"></div>
        <div class="demo-accounts-list" id="demo-accounts">${cards}</div>
        <p class="hint" id="demo-none" hidden>No demo account matches your filter.</p>
        <details class="manual-login-panel">
          <summary>${MIBOS_CONFIG.liveMode ? 'Manual sign in / real account' : 'Manual sign in'}</summary>
          <form id="login-form" novalidate>
            <div class="field"><label for="li-email">Email address</label><input class="input" id="li-email" type="email" autocomplete="email" required placeholder="owner@demo.manabibo.com"></div>
            <div class="field"><label for="li-pass">Password</label><input class="input" id="li-pass" type="password" autocomplete="current-password" required placeholder="${MIBOS_CONFIG.liveMode ? 'Your password' : '123456'}" ${demoPasswordAttributes}></div>
            <div class="flex items-center justify-between" style="margin:2px 0 14px"><label class="checkbox-row"><input type="checkbox" checked> Remember me</label><a href="#/forgot-password">Forgot password?</a></div>
            <button class="btn btn-primary btn-block" type="submit">Sign in</button>
          </form>
        </details>
        <div class="auth-foot">New to MANAB-IBO? <a href="#/register">Create an account</a></div>
      </main>
    </div>`;

    async function signInWith(account) {
      const emailEl = document.getElementById('li-email'), passEl = document.getElementById('li-pass');
      if (emailEl) emailEl.value = account.email;
      if (passEl) passEl.value = account.password;
      try {
        await API.login({ email: account.email, password: account.password, role: account.role, name: account.name, branch: account.branch, industry: account.industry, business: account.business });
      } catch (err) { U.toast('Sign-in failed: ' + err.message, 'error'); return; }
      const roleLabel = (MIBOS_ROLES[account.role] || {}).label || account.role;
      U.toast('Signed in as ' + account.name + ' (' + roleLabel + ').', 'success');
      Router.go('/app/dashboard');
    }

    root().querySelectorAll('.demo-account').forEach(card => card.addEventListener('click', () => {
      const account = MIBOS_DEMO_ACCOUNTS.find(a => a.email === card.dataset.email);
      if (account) signInWith(account);
    }));

    const demoSearch = document.getElementById('demo-search');
    demoSearch.addEventListener('input', () => {
      const q = demoSearch.value.trim().toLowerCase();
      let visible = 0;
      root().querySelectorAll('.demo-account').forEach(card => {
        const show = !q || (card.textContent + ' ' + (card.dataset.industry || '')).toLowerCase().includes(q);
        card.style.display = show ? '' : 'none';
        if (show) visible++;
      });
      document.getElementById('demo-none').hidden = visible > 0;
    });

    document.getElementById('login-form').addEventListener('submit', async e => {
      e.preventDefault();
      const email = document.getElementById('li-email').value.trim().toLowerCase();
      const password = document.getElementById('li-pass').value;
      if (!email) { U.toast('Enter your email address.', 'error'); return; }
      if (!MIBOS_CONFIG.liveMode && !/^\d{6}$/.test(password)) {
        U.toast('Demo password must be exactly 6 digits.', 'error');
        return;
      }
      if (MIBOS_CONFIG.liveMode) {
        // Live mode: authenticate against the server (any account, not just demos).
        try {
          const res = await API.login({ email, password });
          const u = (res && res.data) || {};
          Store.setSession(Object.assign({ email, offline: false }, u));
          U.toast('Signed in.', 'success');
          Router.go('/app/dashboard');
        } catch (err) { U.toast('Sign-in failed: ' + err.message, 'error'); }
        return;
      }
      const account = MIBOS_DEMO_ACCOUNTS.find(a => a.email === email);
      if (!account) { U.toast('No demo account with that email. Pick an account card below or create a free account.', 'error'); return; }
      if (password !== account.password) { U.toast('Incorrect password. Demo accounts use the six-digit password shown on each card.', 'error'); return; }
      await signInWith(account);
    });
  }

  function registerPage() {
    shell('Create your workspace', 'Set up your business in minutes.',
      `<h1>Create account</h1><p class="auth-sub">Start your free 14-day trial.</p>
       <form id="reg-form" novalidate>
         <div class="field"><label for="rg-name">Full name</label><input class="input" id="rg-name" required autocomplete="name"></div>
         <div class="field"><label for="rg-email">Work email</label><input class="input" id="rg-email" type="email" required autocomplete="email"></div>
         <div class="field"><label for="rg-biz">Business name</label><input class="input" id="rg-biz" required></div>
         <div class="field"><label for="rg-ind">Industry</label><select class="select" id="rg-ind">${indOptions}</select></div>
         <div class="field"><label for="rg-pass">Password</label><input class="input" id="rg-pass" type="password" required minlength="8" autocomplete="new-password"><p class="hint">At least 8 characters.</p></div>
         <label class="checkbox-row" style="margin-bottom:14px"><input type="checkbox" required> I agree to the <a href="#/terms">Terms</a> and <a href="#/privacy">Privacy Policy</a></label>
         <button class="btn btn-primary btn-block" type="submit">Create account</button>
       </form>`,
      `Already have an account? <a href="#/login">Sign in</a>`);
    document.getElementById('reg-form').addEventListener('submit', async e => {
      e.preventDefault();
      const payload = { name: document.getElementById('rg-name').value.trim(), email: document.getElementById('rg-email').value.trim(), business: document.getElementById('rg-biz').value.trim(), industry: document.getElementById('rg-ind').value, password: document.getElementById('rg-pass').value };
      if (!payload.name || !payload.email || !payload.business) { U.toast('Complete all required fields.', 'error'); return; }
      try {
        await API.register(payload);
        await API.login({ email: payload.email, password: payload.password, role: 'owner', name: payload.name, industry: payload.industry, business: payload.business, branch: 'Head Office' });
      } catch (err) { U.toast('Registration failed: ' + err.message, 'error'); return; }
      U.toast('Account created. Let us set up your business.', 'success');
      Router.go('/onboarding');
    });
  }

  function forgotPage() {
    shell('Reset password', 'We will email you a secure reset link.',
      `<h1>Forgot password</h1><p class="auth-sub">Enter the email on your account.</p>
       <form id="fp-form"><div class="field"><label for="fp-email">Email address</label><input class="input" id="fp-email" type="email" required></div><button class="btn btn-primary btn-block" type="submit">Send reset link</button></form>`,
      `<a href="#/login">Back to sign in</a>`);
    document.getElementById('fp-form').addEventListener('submit', async e => {
      e.preventDefault();
      const res = await API.forgotPassword(document.getElementById('fp-email').value.trim());
      U.toast(res.message || 'If an account exists, a reset link has been sent.', 'success');
      // Dev servers surface the single-use token (no MTA configured); production
      // delivers it only by email, so this branch simply never triggers there.
      if (res && res.data && res.data.resetToken) {
        U.toast('Dev mode: no mail server configured — taking you to the reset form with your token prefilled.', 'warning');
        Router.go('/reset-password?token=' + encodeURIComponent(res.data.resetToken));
      }
    });
  }

  function resetPage() {
    shell('Set new password', 'Choose a strong new password.',
      `<h1>Reset password</h1><p class="auth-sub">Enter your new password below.</p>
       <form id="rp-form"><div class="field"><label for="rp-email">Account email</label><input class="input" id="rp-email" type="email" required autocomplete="email" placeholder="owner@demo.manabibo.com"></div><div class="field"><label for="rp-token">Reset token</label><input class="input" id="rp-token" required autocomplete="one-time-code" placeholder="Token from your password-reset email"><p class="hint">Single-use token, valid for 60 minutes.</p></div><div class="field"><label for="rp-pass">New password</label><input class="input" id="rp-pass" type="password" required minlength="8"></div><button class="btn btn-primary btn-block" type="submit">Reset password</button></form>`,
      `<a href="#/login">Back to sign in</a>`);
    try { const tq = new URLSearchParams((window.location.hash.split('?')[1] || '')); const tt = tq.get('token'); if (tt) document.getElementById('rp-token').value = tt; } catch (err) { /* ignore */ }
    document.getElementById('rp-form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const rpRes = await API.resetPassword({ email: document.getElementById('rp-email').value.trim(), token: document.getElementById('rp-token').value.trim(), password: document.getElementById('rp-pass').value });
        U.toast(rpRes.message || 'Password updated. Please sign in.', 'success');
      } catch (e) { U.toast('Reset failed: ' + e.message, 'error'); return; }
      Router.go('/login');
    });
  }

  /* Onboarding — 6 steps with progress */
  const STEPS = ['Business', 'Industry', 'Branches', 'Warehouses', 'Staff', 'Plan'];
  function onboardingPage() {
    if (!Store.state.session) { Router.go('/register'); return; }
    let step = 0;
    const data = { business: Store.state.session.business || '', industry: Store.state.session.industry || 'supermarket', branches: 'Ikeja Central', warehouses: 'Main Warehouse', staff: '3', plan: 'Growth' };
    function render() {
      const pct = Math.round(((step + 1) / STEPS.length) * 100);
      const bodies = [
        `<div class="field"><label for="ob-biz">Business name</label><input class="input" id="ob-biz" value="${U.escapeHtml(data.business)}" required></div><div class="field"><label for="ob-reg">Registration / CAC number (optional)</label><input class="input" id="ob-reg" placeholder="RC 1234567"></div>`,
        `<div class="field"><label for="ob-ind">What kind of business do you run?</label><select class="select" id="ob-ind">${indOptions}</select><p class="hint">This adapts terminology and workflows across the platform.</p></div>`,
        `<div class="field"><label for="ob-br">Branches</label><input class="input" id="ob-br" value="${U.escapeHtml(data.branches)}"><p class="hint">Comma-separated branch names, e.g. Ikeja Central, Lekki Phase 1</p></div>`,
        `<div class="field"><label for="ob-wh">Warehouses</label><input class="input" id="ob-wh" value="${U.escapeHtml(data.warehouses)}"><p class="hint">Where stock is received and stored.</p></div>`,
        `<div class="field"><label for="ob-staff">Team size</label><select class="select" id="ob-staff"><option>1–5</option><option>6–20</option><option>21–50</option><option>50+</option></select></div>`,
        `<div class="field"><label for="ob-plan">Choose your plan</label><select class="select" id="ob-plan"><option>Starter — ₦45,000/month</option><option>Growth — ₦120,000/month</option><option>Enterprise — Custom</option></select><p class="hint">You can change plans anytime in Subscription settings.</p></div>`
      ];
      root().innerHTML = `<div class="auth-shell"><aside class="auth-aside"><a class="brand" href="#/" style="color:#fff"><span class="brand-mark"><img src="/icons/icon-192.png" alt="" width="72" height="72"></span><span class="brand-text">MANAB-IBO<small>Intelligent Business Operations</small></span></a>
        <div><h2 style="color:#fff">Set up your business</h2><p style="color:#B9CADC">Step ${step + 1} of ${STEPS.length} — ${STEPS[step]}</p>
        <div class="stepper">${STEPS.map((s, i) => `<div class="stepper-item ${i < step ? 'done' : i === step ? 'active' : ''}"><span class="stepper-num">${i < step ? '✓' : i + 1}</span><span>${s}</span></div>`).join('')}</div>
        <div class="progress" style="margin-top:18px"><div class="progress-bar" style="width:${pct}%"></div></div></div>
        <p style="font-size:.75rem;color:#728CA6">${MIBOS_CONFIG.liveMode ? 'Your setup is saved to your workspace on the server when you finish.' : 'Demo onboarding — saved locally until the backend is connected.'}</p></aside>
        <main class="auth-panel" id="main-root"><div class="auth-card"><h1>${STEPS[step]}</h1><p class="auth-sub">${['Tell us about your business.','Pick the industry that fits best.','Add your branches.','Add your warehouses.','Tell us about your team.','Choose a plan to continue.'][step]}</p>
        <form id="ob-form">${bodies[step]}<div class="form-actions">${step > 0 ? '<button type="button" class="btn btn-outline" id="ob-back">Back</button>' : '<span></span>'}<button type="submit" class="btn btn-primary">${step === STEPS.length - 1 ? 'Finish setup' : 'Continue'}</button></div></form>
        </div></main></div>`;
      const indSel = document.getElementById('ob-ind'); if (indSel) indSel.value = data.industry;
      const back = document.getElementById('ob-back'); if (back) back.addEventListener('click', () => { step--; render(); });
      document.getElementById('ob-form').addEventListener('submit', async e => {
        e.preventDefault();
        if (step === 0) data.business = document.getElementById('ob-biz').value.trim();
        if (step === 1) data.industry = document.getElementById('ob-ind').value;
        if (step === 2) data.branches = document.getElementById('ob-br').value;
        if (step === 3) data.warehouses = document.getElementById('ob-wh').value;
        if (step === 4) data.staff = document.getElementById('ob-staff').value;
        if (step === 5) data.plan = document.getElementById('ob-plan').value;
        if (step < STEPS.length - 1) { step++; render(); }
        else {
          const s = Store.state.session; s.business = data.business; s.industry = data.industry; Store.setSession(s); Store.setPref('industry', data.industry);
          if (MIBOS_CONFIG.liveMode) {
            try {
              const named = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean).map(name => ({ name }));
              const payload = Object.assign({}, data, {
                branches: named(data.branches),
                warehouses: named(data.warehouses),
                teamSize: data.staff
              });
              const res = await API.completeOnboarding(payload);
              if (res && res.data) Store.setSession(Object.assign({}, Store.state.session, res.data));
              if (res && res.workspace) Store.setPref('workspace', res.workspace);
            } catch (err) { U.toast('Setup saved locally — server update failed: ' + err.message, 'warning'); }
          }
          U.toast('Setup complete. Welcome to MANAB-IBO.', 'success');
          Router.go('/app/dashboard');
        }
      });
    }
    render();
  }

  global.AuthPages = { loginPage, registerPage, forgotPage, resetPage, onboardingPage };
})(window);
