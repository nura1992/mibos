/* ==========================================================================
   MANAB-IBO Frontend Configuration & API Contract
   --------------------------------------------------------------------------
   No production API endpoints are hardcoded. The backend team supplies the
   confirmed route map; until then the frontend runs in clearly labelled
   DEVELOPMENT DEMO mode using an in-browser adapter.
   No payment provider secrets belong in this file or anywhere in the client.
   ========================================================================== */
(function (global) {
  'use strict';

  const CONFIG = {
    appName: 'MANAB-IBO',
    tagline: 'Intelligent Business Operations',
    version: '1.0.0-phase1',
    currency: 'NGN',
    locale: 'en-NG',
    // Laravel session/CSRF: read from page meta when rendered by Blade.
    csrfToken: (document.querySelector('meta[name="csrf-token"]') || {}).content || '',
    apiBase: (document.querySelector('meta[name="api-base"]') || {}).content || '',
    demoMode: true,
    offlineApproved: true,
    paymentProviders: [
      { id: 'moniepoint', label: 'Moniepoint', enabled: false, note: 'Awaiting backend configuration' },
      { id: 'paystack', label: 'Paystack', enabled: false, note: 'Awaiting backend configuration' },
      { id: 'flutterwave', label: 'Flutterwave', enabled: false, note: 'Awaiting backend configuration' },
      { id: 'ercaspay', label: 'ERCAS / ErcasPay', enabled: false, note: 'Awaiting backend configuration' },
      { id: 'erranpay', label: 'ErranPay', enabled: false, note: 'Subject to confirmed provider integration' }
    ]
  };

  /* Contract slots — fill only with endpoints confirmed by the Laravel backend.
     Every response is expected to be JSON with { data, meta?, message? }. */
  const ENDPOINTS = {
    auth: { login: null, register: null, logout: null, me: null, forgotPassword: null, resetPassword: null, verifyEmail: null, twoFactor: null },
    onboarding: { business: null, industry: null, branches: null, warehouses: null, staff: null, plan: null, complete: null },
    dashboard: { owner: null, branchManager: null, cashier: null, accountant: null, inventory: null },
    products: { list: null, get: null, create: null, update: null, delete: null, categories: null, brands: null, units: null, variants: null },
    inventory: { overview: null, receive: null, adjust: null, transfer: null, count: null, reserve: null, warehouses: null, movements: null, valuation: null, expiry: null },
    pos: { products: null, sale: null, suspend: null, resume: null, returns: null, shifts: null, receipts: null },
    payments: { methods: null, initiate: null, verify: null, refunds: null, transactions: null, settlements: null, reconcile: null },
    crm: { customers: null, groups: null, loyalty: null, debts: null, communications: null },
    procurement: { suppliers: null, requests: null, orders: null, goodsReceived: null, invoices: null, payments: null },
    finance: { accounts: null, income: null, expenses: null, journals: null, cashbook: null, banks: null, receivables: null, payables: null, statements: null, ledger: null },
    hr: { employees: null, departments: null, attendance: null, leave: null, payroll: null, performance: null },
    marketing: { marketers: null, targets: null, rules: null, commissions: null, reports: null },
    manufacturing: { materials: null, recipes: null, bom: null, plans: null, batches: null, consumption: null, output: null, costing: null },
    logistics: { orders: null, waybills: null, dispatch: null, tracking: null, confirmation: null },
    subscription: { plans: null, current: null, billing: null, change: null, addons: null, limits: null },
    reports: { sales: null, inventory: null, profitLoss: null, expenses: null, cashflow: null, customers: null, suppliers: null, employees: null, commissions: null, production: null, branches: null },
    settings: { profile: null, business: null, branches: null, users: null, roles: null, notifications: null }
  };


  /* Phase 2 confirmed contract (reference backend in server/server.js;
     Laravel will expose the identical routes — see docs/PHASE_2_BACKEND_INTEGRATION.md).
     Used only when live mode is enabled (?live=1 or demoMode:false). */
  const ENDPOINTS_LIVE = {
    csrf: '/api/csrf-token',
    auth: { login: '/api/auth/login', register: '/api/auth/register', logout: '/api/auth/logout', me: '/api/auth/me', forgotPassword: '/api/auth/forgot-password', resetPassword: '/api/auth/reset-password' },
    dashboard: { owner: '/api/dashboard/owner', director: '/api/dashboard/director', branch_manager: '/api/dashboard/branch_manager', branchManager: '/api/dashboard/branch_manager', cashier: '/api/dashboard/cashier', accountant: '/api/dashboard/accountant', inventory: '/api/dashboard/inventory', warehouse: '/api/dashboard/warehouse_manager', procurement: '/api/dashboard/procurement_officer', marketer: '/api/dashboard/marketer', production: '/api/dashboard/production_manager', logistics: '/api/dashboard/delivery_operator', auditor: '/api/dashboard/auditor', super_admin: '/api/dashboard/super_admin' },
    products: { list: '/api/products', create: '/api/products', update: '/api/products/:id', delete: '/api/products/:id' },
    inventory: { overview: '/api/inventory/overview', adjust: '/api/inventory/adjust' },
    pos: { sale: '/api/pos/sales' },
    payments: { transactions: '/api/payments/transactions', providers: '/api/payments/providers' },
    crm: { customers: '/api/customers' },
    hr: { employees: '/api/employees' },
    marketing: { marketers: '/api/marketing/marketers' },
    manufacturing: { batches: '/api/manufacturing/batches' },
    logistics: { deliveries: '/api/logistics/deliveries' },
    procurement: { suppliers: '/api/suppliers' },
    onboarding: { complete: '/api/onboarding/complete' },
    workspace: '/api/workspace',
    reports: { generate: '/api/reports/generate', download: '/api/reports/:id/download' },
    // Confirmed by the Retail & Supermarket Laravel command-centre routes in
    // laravel/routes/api.php. Demo mode deliberately has no retail fallback.
    retail: {
      context: '/api/retail/context', dashboard: '/api/retail/dashboard', search: '/api/retail/search',
      modules: '/api/retail/modules/:module', notifications: '/api/retail/notifications',
      reports: '/api/retail/reports/:type', settings: '/api/retail/settings', branchAccess: '/api/retail/branch-access'
    }
  };

  const INDUSTRIES = {
    supermarket: { label: 'Retail & Supermarket', short: 'Supermarket', itemLabel: 'Product', saleLabel: 'Sale', stockLabel: 'Stock', features: ['Fast barcode checkout', 'Multi-branch pricing', 'Daily cash-up'] },
    pharmacy: { label: 'Pharmacy & Chemist', short: 'Pharmacy', itemLabel: 'Medicine', saleLabel: 'Dispense', stockLabel: 'Batch Stock', features: ['Batch & expiry tracking', 'Controlled-item controls', 'Expiry alerts'] },
    bakery: { label: 'Bakery', short: 'Bakery', itemLabel: 'Baked Item', saleLabel: 'Sale', stockLabel: 'Stock', features: ['Recipes & BOM', 'Daily production batches', 'Raw material costing'] },
    wholesale: { label: 'Wholesale & Distribution', short: 'Wholesale', itemLabel: 'SKU', saleLabel: 'Order', stockLabel: 'Stock', features: ['Bulk price tiers', 'Customer credit limits', 'Delivery dispatch'] },
    boutique: { label: 'Boutique & Fashion', short: 'Boutique', itemLabel: 'Style', saleLabel: 'Sale', stockLabel: 'Stock', features: ['Size & colour variants', 'Product imagery', 'Loyalty & returns'] },
    factory: { label: 'Factory & Manufacturing', short: 'Factory', itemLabel: 'Material / Product', saleLabel: 'Order', stockLabel: 'Inventory', features: ['Raw materials', 'Production planning', 'Finished-goods costing'] }
  };

  const ROLES = {
    owner: { label: 'Business Owner', dashboard: 'owner', permissions: ['*'] },
    director: { label: 'Director', dashboard: 'director', permissions: ['dashboard.view', 'reports.view', 'finance.view', 'approvals.review'] },
    branch_manager: { label: 'Branch Manager', dashboard: 'branch_manager', permissions: ['dashboard.view', 'pos.use', 'inventory.view', 'approvals.review', 'staff.view'] },
    cashier: { label: 'Cashier', dashboard: 'cashier', permissions: ['dashboard.view', 'pos.use', 'customers.view'] },
    accountant: { label: 'Accountant', dashboard: 'accountant', permissions: ['dashboard.view', 'finance.view', 'reports.view', 'reconciliation.view'] },
    inventory_controller: { label: 'Inventory Controller', dashboard: 'inventory', permissions: ['dashboard.view', 'products.manage', 'inventory.manage', 'procurement.view'] },
    warehouse_manager: { label: 'Warehouse Manager', dashboard: 'warehouse', permissions: ['dashboard.view', 'inventory.manage', 'logistics.view'] },
    procurement_officer: { label: 'Procurement Officer', dashboard: 'procurement', permissions: ['dashboard.view', 'procurement.manage', 'inventory.view'] },
    marketer: { label: 'Marketer', dashboard: 'marketer', permissions: ['dashboard.view', 'crm.manage', 'marketing.view'] },
    production_manager: { label: 'Production Manager', dashboard: 'production', permissions: ['dashboard.view', 'manufacturing.manage', 'inventory.view'] },
    delivery_operator: { label: 'Delivery Operator', dashboard: 'logistics', permissions: ['dashboard.view', 'logistics.manage'] },
    auditor: { label: 'Auditor', dashboard: 'auditor', permissions: ['dashboard.view', 'reports.view', 'finance.view', 'audit.view'] },
    super_admin: { label: 'Platform Super Administrator', dashboard: 'super_admin', permissions: ['*', 'platform.manage'] }
  };


  /* Demo accounts — original role accounts plus a Branch Manager for every
     industry. In production these are replaced by real Laravel users with
     server-assigned roles; passwords here are public demo credentials, never
     real secrets. */
  const DEMO_PASSWORD = '123456';
  const DEMO_ACCOUNTS = [
    { role: 'owner', name: 'Chinedu Eze', email: 'owner@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Ikeja Central', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'director', name: 'Fatima Bello', email: 'director@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Head Office', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'branch_manager', name: 'Tunde Balogun', email: 'branch.manager@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Ikeja Central', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'cashier', name: 'Funke Ade', email: 'cashier@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Ikeja Central', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'accountant', name: 'Ngozi Eze', email: 'accountant@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Head Office', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'inventory_controller', name: 'Halima Sule', email: 'inventory@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Main Warehouse', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'warehouse_manager', name: 'Emeka Obi', email: 'warehouse@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Main Warehouse', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'procurement_officer', name: 'Ibrahim Musa', email: 'procurement@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Head Office', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'marketer', name: 'Bisi Adeyemi', email: 'marketer@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Ikeja Central', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'production_manager', name: 'Segun Adebayo', email: 'production@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Central Production Unit', industry: 'bakery', business: 'Demo Enterprise Ltd' },
    { role: 'delivery_operator', name: 'Maryam Yusuf', email: 'delivery@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Logistics Hub', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'auditor', name: 'Folake Bankole', email: 'auditor@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Head Office', industry: 'supermarket', business: 'Demo Enterprise Ltd' },
    { role: 'super_admin', name: 'Manab Platform Admin', email: 'superadmin@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Manab Technologies (Platform)', industry: 'supermarket', business: 'Manab Technologies' },
    { role: 'branch_manager', name: 'Amina Bakare', email: 'bakery.manager@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Bakery Central', industry: 'bakery', business: 'Golden Crust Bakery Ltd' },
    { role: 'branch_manager', name: 'Chidi Okafor', email: 'wholesale.manager@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Distribution Hub', industry: 'wholesale', business: 'Wholesale & Distribution Ltd' },
    { role: 'branch_manager', name: 'Zainab Bello', email: 'boutique.manager@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Boutique Flagship', industry: 'boutique', business: 'Boutique & Fashion Ltd' },
    { role: 'branch_manager', name: 'Femi Adeyemi', email: 'factory.manager@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Factory Floor', industry: 'factory', business: 'Factory & Manufacturing Ltd' },
    { role: 'branch_manager', name: 'Aisha Musa', email: 'pharmacy.manager@demo.manabibo.com', password: DEMO_PASSWORD, branch: 'Pharmacy Central', industry: 'pharmacy', business: 'Pharmacy & Chemist Ltd' }
  ];

  /* Navigation manifest. `key` maps to a page route under #/app/<key>.
     `roles` is the allow-list; '*' means every authenticated role. */
  const NAV = [
    { section: 'Overview', items: [
      { key: 'dashboard', label: 'Dashboard', icon: 'grid', roles: '*' }
    ]},
    { section: 'Operations', items: [
      { key: 'pos', label: 'Point of Sale', icon: 'cart', roles: ['owner','director','branch_manager','cashier','super_admin'] },
      { key: 'payments', label: 'Payments', icon: 'card', roles: ['owner','director','branch_manager','cashier','accountant','super_admin'] },
      { key: 'products', label: 'Products & Catalog', icon: 'box', roles: '*' },
      { key: 'inventory', label: 'Inventory & Stock', icon: 'layers', roles: '*' }
    ]},
    { section: 'Relationships', items: [
      { key: 'customers', label: 'Customers / CRM', icon: 'users', roles: ['owner','director','branch_manager','cashier','accountant','marketer','super_admin'] },
      { key: 'suppliers', label: 'Procurement', icon: 'truck', roles: ['owner','director','accountant','inventory_controller','procurement_officer','warehouse_manager','super_admin'] }
    ]},
    { section: 'Finance & People', items: [
      { key: 'finance', label: 'Finance & Accounting', icon: 'wallet', roles: ['owner','director','branch_manager','accountant','auditor','super_admin'] },
      { key: 'hr', label: 'HR & Payroll', icon: 'badge', roles: ['owner','director','branch_manager','accountant','auditor','super_admin'] },
      { key: 'marketing', label: 'Marketing & Commission', icon: 'megaphone', roles: ['owner','director','branch_manager','marketer','accountant','super_admin'] }
    ]},
    { section: 'Production & Delivery', items: [
      { key: 'manufacturing', label: 'Manufacturing', icon: 'factory', roles: ['owner','director','branch_manager','production_manager','inventory_controller','warehouse_manager','super_admin'] },
      { key: 'logistics', label: 'Logistics', icon: 'route', roles: ['owner','director','branch_manager','warehouse_manager','delivery_operator','super_admin'] }
    ]},
    { section: 'Insights & Account', items: [
      { key: 'reports', label: 'Reports & Analytics', icon: 'chart', roles: '*' },
      { key: 'subscription', label: 'Subscription', icon: 'crown', roles: ['owner','director','super_admin'] },
      { key: 'settings', label: 'Settings', icon: 'settings', roles: '*' }
    ]}
  ];

  const PUBLIC_NAV = [
    { label: 'Features', href: '#/features' },
    { label: 'Solutions', href: '#/solutions', children: [
      { label: 'All Solutions', href: '#/solutions' },
      { label: 'Retail & Supermarket', href: '#/solutions/retail' },
      { label: 'Pharmacy & Chemist', href: '#/solutions/pharmacy' },
      { label: 'Bakery', href: '#/solutions/bakery' },
      { label: 'Wholesale & Factory', href: '#/solutions/wholesale' },
      { label: 'Boutique', href: '#/solutions/boutique' }
    ]},
    { label: 'Pricing', href: '#/pricing' },
    { label: 'About', href: '#/about' },
    { label: 'FAQ', href: '#/faq' },
    { label: 'Contact', href: '#/contact' }
  ];

  /* Live mode: open the app with ?live=1 (e.g. /?live=1#/login) to talk to
     the Phase 2 backend with cookie sessions. Default remains Phase 1 demo. */
  try {
    const qs = new URLSearchParams((global.location && global.location.search) || '');
    if (qs.get('live') === '1') {
      CONFIG.demoMode = false;
      CONFIG.liveMode = true;
      CONFIG.useSessionCookie = true;
      CONFIG.apiBase = '';
      CONFIG.version = '2.0.0-phase2';
    }
  } catch (e) {}
  global.MIBOS_CONFIG = CONFIG;
  global.MIBOS_ENDPOINTS = ENDPOINTS;
  global.MIBOS_ROLES = ROLES;
  global.MIBOS_NAV = NAV;
  global.MIBOS_PUBLIC_NAV = PUBLIC_NAV;
  global.MIBOS_INDUSTRIES = INDUSTRIES;
  global.MIBOS_DEMO_ACCOUNTS = DEMO_ACCOUNTS;
  global.MIBOS_DEMO_PASSWORD = DEMO_PASSWORD;
  global.MIBOS_LIVE_ENDPOINTS = ENDPOINTS_LIVE;
})(window);
