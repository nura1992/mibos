/* MANAB-IBO Public Website — 17 pages */
(function (global) {
  'use strict';
  const U = global.UI, CFG = global.MIBOS_CONFIG;
  const root = () => document.getElementById('app-root');

  function header(active) {
    const links = MIBOS_PUBLIC_NAV.map(n => {
      if (n.children) return `<div class="nav-dropdown"><a href="${n.href}" class="${active === n.href ? 'active' : ''}">${U.escapeHtml(n.label)}</a><div class="nav-dropdown-menu">${n.children.map(c => `<a href="${c.href}">${U.escapeHtml(c.label)}</a>`).join('')}</div></div>`;
      return `<a href="${n.href}" class="${active === n.href ? 'active' : ''}">${U.escapeHtml(n.label)}</a>`;
    }).join('');
    return `<header class="site-header"><div class="container-wide">
      <a class="brand" href="#/"><span class="brand-mark"><img src="/icons/icon-192.png" alt="" width="72" height="72"></span><span class="brand-text">MANAB-IBO<small>Intelligent Business Operations</small></span></a>
      <nav class="site-nav" aria-label="Primary">${links}</nav>
      <div class="header-actions"><a class="btn btn-ghost btn-sm" href="#/login">Sign in</a><a class="btn btn-primary btn-sm" href="#/register">Start free trial</a><button class="menu-toggle icon-btn" data-menu aria-label="Open menu">${U.icon('menu')}</button></div>
    </div><nav class="mobile-nav" data-mobile-nav aria-label="Mobile">${links}</nav></header>`;
  }
  function footer() {
    return `<footer class="site-footer"><div class="container-wide"><div class="footer-grid">
      <div><a class="brand" href="#/"><span class="brand-mark"><img src="/icons/icon-192.png" alt="" width="72" height="72"></span><span class="brand-text">MANAB-IBO<small>Intelligent Business Operations</small></span></a><p style="font-size:.85rem;margin-top:14px">One platform for retail, pharmacy, bakery, wholesale, boutique and factory operations — sales, inventory, finance, HR, production and delivery in one place.</p></div>
      <div><h3>Product</h3><a href="#/features">Features</a><a href="#/pricing">Pricing</a><a href="#/solutions">Solutions</a><a href="#/help">Help centre</a></div>
      <div><h3>Company</h3><a href="#/about">About us</a><a href="#/careers">Careers</a><a href="#/partners">Partners</a><a href="#/press">Press</a></div>
      <div><h3>Legal</h3><a href="#/privacy">Privacy policy</a><a href="#/terms">Terms of service</a><a href="#/security">Security</a><a href="#/status">System status</a></div>
    </div><div class="footer-bottom"><span>© ${new Date().getFullYear()} MANAB-IBO. All rights reserved.</span><span>Built for Nigerian businesses · NGN · en-NG · Powered by Manab Technologies</span></div></div></footer>`;
  }
  function page(body, active) {
    root().innerHTML = header(active) + `<main id="main-root">${body}</main>` + footer();
    const t = root().querySelector('[data-menu]');
    if (t) t.addEventListener('click', () => root().querySelector('[data-mobile-nav]').classList.toggle('open'));
  }
  function hero(title, lead, crumbs) {
    return `<section class="page-hero"><div class="container"><div class="breadcrumbs-public"><a href="#/">Home</a> ${crumbs ? '· ' + crumbs : ''}</div><h1>${U.escapeHtml(title)}</h1><p>${U.escapeHtml(lead)}</p></div></section>`;
  }
  function cta() {
    return `<section class="section" style="padding-top:0"><div class="container"><div class="cta-band"><h2>Run your entire business from one dashboard.</h2><p>Start with a free 14-day trial. No card required. Your data stays yours — export anytime.</p><div class="hero-actions"><a class="btn btn-primary" href="#/register">Create free account</a><a class="btn btn-outline" href="#/pricing">See pricing</a></div></div></div></section>`;
  }
  const FEATURES = [
    { icon: 'cart', title: 'Point of Sale', text: 'Fast barcode checkout, offline mode and instant receipts for every branch.' },
    { icon: 'layers', title: 'Inventory & Stock', text: 'Multi-warehouse stock, batch & expiry tracking, transfers and cycle counts.' },
    { icon: 'wallet', title: 'Finance & Accounting', text: 'Income, expenses, journals, cashbook, receivables, payables and statements.' },
    { icon: 'users', title: 'CRM & Customers', text: 'Customer groups, loyalty points, debt tracking and communication history.' },
    { icon: 'truck', title: 'Procurement', text: 'Supplier management, purchase requests, goods-received notes and invoices.' },
    { icon: 'factory', title: 'Manufacturing', text: 'Recipes, BOM, production plans, batches, material consumption and costing.' },
    { icon: 'route', title: 'Logistics', text: 'Dispatch, waybills, delivery tracking and proof of delivery.' },
    { icon: 'chart', title: 'Reports & Analytics', text: 'Sales, profit & loss, cash flow, branch performance and commission reports.' },
    { icon: 'badge', title: 'HR & Payroll', text: 'Employees, attendance, leave, payroll and performance reviews.' }
  ];
  const IND_ICONS = { supermarket: 'store', pharmacy: 'pill', bakery: 'chef', wholesale: 'truck', boutique: 'shirt', factory: 'factory' };

  function home() {
    const inds = Object.entries(MIBOS_INDUSTRIES).map(([k, v]) => `<a class="industry-card card" href="#/solutions/${k}"><div class="feature-icon">${U.icon(IND_ICONS[k] || 'store')}</div><h3>${U.escapeHtml(v.label)}</h3><p>${U.escapeHtml(v.features.join(' · '))}</p><span class="industry-link">Explore solution →</span></a>`).join('');
    page(`<section class="hero"><div class="container-wide">
      <div><span class="eyebrow">${U.icon('spark')} Intelligent Business Operations</span>
        <h1>Run your entire business from <span>one intelligent platform.</span></h1>
        <p class="hero-lead">MANAB-IBO unifies sales, inventory, finance, HR, production and delivery for supermarkets, pharmacies, bakeries, boutiques, wholesalers and factories — across every branch.</p>
        <div class="hero-actions"><a class="btn btn-primary btn-lg" href="#/register">Start free trial</a><a class="btn btn-outline btn-lg" href="#/features">Explore features</a></div>
        <div class="hero-trust"><span>${U.icon('check')} No card required</span><span>${U.icon('check')} Offline POS</span><span>${U.icon('check')} Multi-branch</span><span>${U.icon('check')} Nigerian payments ready</span></div></div>
      <div class="preview-frame"><div class="preview-bar"><i></i><i></i><i></i><span>MANAB-IBO Dashboard — illustrative preview</span></div>
        <div class="preview-body"><div class="preview-side"><div></div><div></div><div></div><div></div><div></div></div>
        <div class="preview-main"><div class="preview-kpis"><div class="preview-kpi"><small>Today's Sales</small><strong>₦842,500</strong></div><div class="preview-kpi"><small>Transactions</small><strong>318</strong></div><div class="preview-kpi"><small>Low Stock</small><strong>6 items</strong></div></div>
        <div class="preview-chart"><strong style="font-size:.8rem;color:var(--navy)">Weekly Sales</strong><div class="preview-bars"><span style="height:55%"></span><span style="height:68%"></span><span style="height:52%"></span><span style="height:74%"></span><span style="height:86%"></span><span style="height:100%"></span><span style="height:79%"></span></div><div class="preview-note">Sample preview — not live data</div></div></div></div></div>
    </div></section>
    <section class="section"><div class="container"><div class="section-head center"><span class="section-tag">Platform</span><h2>Everything you need to operate, in one place</h2><p>Nine connected modules replace spreadsheets, paper receipts and disconnected tools.</p></div>
    <div class="grid-3">${FEATURES.map(f => `<div class="feature-card card"><div class="feature-icon">${U.icon(f.icon)}</div><h3>${f.title}</h3><p>${f.text}</p></div>`).join('')}</div></div></section>
    <section class="section section-alt"><div class="container"><div class="section-head"><span class="section-tag">Industry solutions</span><h2>Built for your kind of business</h2><p>Terminology, workflows and controls adapt to your industry — not the other way round.</p></div>
    <div class="grid-3">${inds}</div></div></section>
    <section class="section section-navy"><div class="container"><div class="split"><div><span class="section-tag">Why MANAB-IBO</span><h2>Visibility across every branch, every day</h2><p>Owners and managers see sales, stock and cash in real time — and act before small issues become losses.</p>
    <ul class="checklist">${['Real-time multi-branch dashboards','Offline POS with automatic sync','Role-based access for 13 staff roles','Nigerian payment providers: Moniepoint, Paystack, Flutterwave, ERCAS and ErranPay'].map(x => `<li>${U.icon('check')}<span>${x}</span></li>`).join('')}</ul></div>
    <div class="split-visual"><h3 style="color:#fff">Today across all branches</h3><div class="mini-list"><div class="mini-item"><span>Sales</span><strong>₦842,500</strong></div><div class="mini-item"><span>Transactions</span><strong>318</strong></div><div class="mini-item"><span>Pending sync</span><strong>2</strong></div><div class="mini-item"><span>Low-stock alerts</span><strong>6</strong></div></div><p style="font-size:.72rem;margin-top:12px;color:#9DB3C9">Illustrative figures for demonstration.</p></div></div></div></section>
    <section class="section"><div class="container"><div class="section-head center"><span class="section-tag">Customer stories</span><h2>Loved by growing businesses</h2></div>
    <div class="placeholder-banner">${U.icon('info')}<div><strong>Placeholder testimonials.</strong> The quotes below are illustrative sample content and will be replaced with genuine customer testimonials once supplied.</div></div>
    <div class="grid-3">${[['Adaeze Okafor','Supermarket owner, Lagos','We closed our books in minutes instead of hours. Branch stock is finally accurate.'],['Bisi Adeyemi','Wholesale distributor','Credit limits and delivery tracking saved us from repeated bad debts.'],['Chidi Nwosu','Pharmacy chain manager','Batch and expiry alerts mean we never sell expired stock.']].map(q => `<div class="quote-card card"><blockquote>“${q[2]}”</blockquote><div class="quote-author"><span class="avatar">${U.initials(q[0])}</span><div><strong>${q[0]}</strong>${q[1]}</div></div></div>`).join('')}</div></div></section>
    ${cta()}`);
  }
  function featuresPage() {
    page(hero('Features', 'Nine connected modules covering the full lifecycle of your business — from purchase order to delivery confirmation.') + `<section class="section"><div class="container"><div class="grid-3">${FEATURES.map(f => `<div class="feature-card card"><div class="feature-icon">${U.icon(f.icon)}</div><h3>${f.title}</h3><p>${f.text}</p></div>`).join('')}</div></div></section>` + cta(), '#/features');
  }
  function solutionsPage() {
    const cards = Object.entries(MIBOS_INDUSTRIES).map(([k, v]) => `<a class="industry-card card" href="#/solutions/${k}"><div class="feature-icon">${U.icon(IND_ICONS[k] || 'store')}</div><h3>${U.escapeHtml(v.label)}</h3><p>${U.escapeHtml(v.features.join(' · '))}</p><span class="industry-link">Explore →</span></a>`).join('');
    page(hero('Solutions by industry', 'Each solution adapts labels, workflows and controls to how your business actually operates.') + `<section class="section"><div class="container"><div class="grid-3">${cards}</div></div></section>` + cta(), '#/solutions');
  }
  function solutionDetail(params) {
    const key = params.p1 || 'supermarket';
    const ind = MIBOS_INDUSTRIES[key] || MIBOS_INDUSTRIES.supermarket;
    page(hero(ind.label, 'How MANAB-IBO works for ' + ind.label.toLowerCase() + ' businesses.') + `<section class="section"><div class="container"><div class="split"><div><span class="section-tag">${U.escapeHtml(ind.short)}</span><h2>Terminology and workflows that match your business</h2><ul class="checklist">${ind.features.map(f => `<li>${U.icon('check')}<span>${f}</span></li>`).join('')}<li>${U.icon('check')}<span>Items are called “${ind.itemLabel}”, sales are “${ind.saleLabel}” and stock is “${ind.stockLabel}”.</span></li></ul></div><div class="card" style="padding:26px"><h3>Typical workflow</h3><ol style="color:var(--muted);font-size:.9rem;line-height:1.9"><li>Receive stock from suppliers with batch details</li><li>Track ${ind.stockLabel.toLowerCase()} across branches and warehouses</li><li>Record each ${ind.saleLabel.toLowerCase()} at POS or online</li><li>Reconcile payments and review profit daily</li></ol></div></div></div></section>` + cta(), '#/solutions');
  }
  function pricingPage() {
    const plans = [
      { name: 'Starter', price: '₦45,000', per: '/month', feats: ['1 branch · 5 users','POS + Inventory','Basic reports','Email support'] },
      { name: 'Growth', price: '₦120,000', per: '/month', featured: true, feats: ['5 branches · 25 users','All modules incl. Finance & HR','CRM, procurement & logistics','Priority support'] },
      { name: 'Enterprise', price: 'Custom', per: '', feats: ['Unlimited branches & users','Manufacturing & custom roles','Dedicated account manager','SLA & onboarding'] }
    ];
    page(hero('Pricing', 'Transparent plans that scale with your business. All prices in Nigerian Naira.') + `<section class="section"><div class="container"><div class="pricing-grid">${plans.map(p => `<div class="price-card ${p.featured ? 'featured' : ''}">${p.featured ? '<span class="popular">Most popular</span>' : ''}<h2>${p.name}</h2><div class="price-amount">${p.price}<small>${p.per}</small></div><ul class="checklist">${p.feats.map(f => `<li>${U.icon('check')}<span>${f}</span></li>`).join('')}</ul><a class="btn ${p.featured ? 'btn-primary' : 'btn-outline'} mt-auto" href="#/register">Start with ${p.name}</a></div>`).join('')}</div><p style="text-align:center;color:var(--muted);font-size:.8rem;margin-top:24px">Prices shown are illustrative and will be confirmed at checkout. Cancel anytime.</p></div></section>` + cta(), '#/pricing');
  }
  function faqPage() {
    const faqs = [['Does MANAB-IBO work offline?','Yes. Approved POS sales can be recorded offline and queued locally. They sync automatically when connectivity returns. Locally pending sales are always shown separately from server-confirmed sales.'],['Which payment providers are supported?','Moniepoint, Paystack, Flutterwave, ERCAS (ErcasPay) and ErranPay. Providers are enabled by the backend after verification — payment status is only ever shown as confirmed after server-side verification.'],['Can I use it for multiple branches?','Yes. Multi-branch stock, pricing, staff and reporting are built in from the start.'],['Is my data secure?','Access is role-based, sessions are protected, and sensitive credentials are never stored in the browser.'],['Can I export my data?','Yes. Reports and records can be exported at any time.']];
    page(hero('Frequently asked questions', 'Answers to the questions we hear most often.') + `<section class="section"><div class="container" style="max-width:760px">${faqs.map(f => `<details class="faq-item"><summary>${f[0]}</summary><div class="faq-body">${f[1]}</div></details>`).join('')}</div></section>` + cta(), '#/faq');
  }
  function contactPage() {
    page(hero('Contact us', 'Talk to our team about your business needs.') + `<section class="section"><div class="container"><div class="split"><div><h2>Get in touch</h2><p style="color:var(--muted)">Email: hello@manabibo.com · Phone: +234 800 000 0000 · Lagos, Nigeria</p><ul class="checklist"><li>${U.icon('check')}<span>Response within one business day</span></li><li>${U.icon('check')}<span>Free onboarding consultation</span></li></ul></div><form class="card" id="contact-form" style="padding:26px"><div class="field"><label for="cf-name">Full name</label><input class="input" id="cf-name" required></div><div class="field"><label for="cf-email">Email</label><input class="input" id="cf-email" type="email" required></div><div class="field"><label for="cf-msg">Message</label><textarea class="input" id="cf-msg" rows="4" required></textarea></div><button class="btn btn-primary" type="submit">Send message</button></form></div></div></section>`);
    document.getElementById('contact-form').addEventListener('submit', e => { e.preventDefault(); U.toast('Message sent. We will reply shortly.', 'success'); e.target.reset(); });
  }
  function infoPage(title, lead, body, active) {
    page(hero(title, lead) + `<section class="section"><div class="container" style="max-width:760px">${body}</div></section>` + cta(), active);
  }

  global.PublicPages = {
    home, featuresPage, solutionsPage, solutionDetail, pricingPage, faqPage, contactPage,
    about: () => infoPage('About MANAB-IBO', 'We help Nigerian businesses operate with clarity and confidence.', '<p>MANAB-IBO (Intelligent Business Operations) is a multi-tenant SaaS ERP/CRM built for supermarkets, pharmacies, bakeries, boutiques, wholesalers and factories. Our mission is simple: give every business owner a single, trustworthy view of their operations.</p><p>We are a Lagos-based team of engineers, accountants and retail operators who have lived the problems we solve.</p>'),
    privacy: () => infoPage('Privacy policy', 'How we collect, use and protect your data.', '<p>We collect only the data required to operate your account: business profile, staff, inventory, sales and financial records. We never sell personal data. Sensitive credentials are never stored in browsers or client-side storage.</p><p>You may request export or deletion of your data at any time via Settings or by contacting support.</p>'),
    terms: () => infoPage('Terms of service', 'The agreement between you and MANAB-IBO.', '<p>By using MANAB-IBO you agree to use the platform lawfully, to maintain accurate records, and to keep your account credentials confidential. Subscription fees are billed in advance and are refundable per our billing policy.</p>'),
    security: () => infoPage('Security', 'How we protect your business data.', '<p>Role-based access control, encrypted transport, server-side authorization and audit trails protect every record. Payment provider secrets live only on the server — never in browser code. Payment success is only ever declared after server-side verification.</p>'),
    partners: () => infoPage('Partners', 'Grow with MANAB-IBO.', '<p>We partner with accountants, POS hardware suppliers, payment providers and industry consultants. Contact us to join the partner programme.</p>'),
    careers: () => infoPage('Careers', 'Build the future of business operations with us.', '<p>We are hiring engineers, product designers and customer success specialists in Lagos and remotely. Send your CV to careers@manabibo.com.</p>'),
    press: () => infoPage('Press', 'MANAB-IBO in the media.', '<p>For media enquiries, contact press@manabibo.com. Brand assets and company facts are available on request.</p>'),
    blog: () => infoPage('Blog', 'Guides and insights for business owners.', '<p>Articles on inventory control, cash management, branch operations and Nigerian business compliance — coming soon.</p>'),
    help: () => infoPage('Help centre', 'Guides, tutorials and support.', '<p>Start with the FAQ, then explore feature guides for POS, inventory and finance. Still stuck? Email support@manabibo.com.</p>'),
    status: () => infoPage('System status', 'Current availability of MANAB-IBO services.', '<p>All systems operational. API, POS sync and payment verification services are running normally.</p>')
  };
})(window);
