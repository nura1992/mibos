/* ==========================================================================
   MANAB-IBO State Store & Development Demo Dataset
   --------------------------------------------------------------------------
   All records in DEMO are explicitly illustrative development fixtures.
   They are NEVER presented as production figures.
   ========================================================================== */
(function (global) {
  'use strict';

  const KEY = 'manabibo.session.v1';
  const PREF = 'manabibo.prefs.v1';

  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (_) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }

  const state = {
    session: load(KEY, null),
    prefs: load(PREF, { collapsed: false, density: 'comfortable', industry: 'supermarket' }),
    branches: [],
    activeBranch: 'all',
    notifications: []
  };

  const DEMO = {
    /* Generic illustrative catalog; rendered with industry-aware terminology. */
    products: [
      { id: 'PRD-1001', sku: 'SUP-MIL-001', name: 'Fresh Whole Milk 1L', category: 'Dairy', brand: 'Harvest Fields', unit: 'Bottle', cost: 780, price: 1050, stock: 142, reorder: 30, status: 'active', batch: 'B-2412A', expiry: '2027-03-15', supplier: 'Delta Foods Ltd' },
      { id: 'PRD-1002', sku: 'SUP-RIC-002', name: 'Premium Parboiled Rice 5kg', category: 'Grains', brand: 'Golden Grain', unit: 'Bag', cost: 5400, price: 6850, stock: 64, reorder: 20, status: 'active', batch: 'B-2411C', expiry: '2027-09-01', supplier: 'Delta Foods Ltd' },
      { id: 'PRD-1003', sku: 'SUP-OIL-003', name: 'Vegetable Cooking Oil 5L', category: 'Pantry', brand: 'Suncrest', unit: 'Jerrycan', cost: 8200, price: 9800, stock: 18, reorder: 25, status: 'low_stock', batch: 'B-2501B', expiry: '2028-01-20', supplier: 'Lagos Wholesale Co' },
      { id: 'PRD-1004', sku: 'SUP-SUG-004', name: 'Granulated Sugar 2kg', category: 'Pantry', brand: 'SweetLife', unit: 'Pack', cost: 2100, price: 2650, stock: 95, reorder: 30, status: 'active', batch: 'B-2502A', expiry: '2027-12-10', supplier: 'Lagos Wholesale Co' },
      { id: 'PRD-1005', sku: 'SUP-BRD-005', name: 'Artisan Sourdough Loaf', category: 'Bakery', brand: 'In-House', unit: 'Loaf', cost: 950, price: 1600, stock: 12, reorder: 15, status: 'low_stock', batch: 'BK-1230', expiry: '2026-12-31', supplier: 'Internal Production' },
      { id: 'PRD-1006', sku: 'SUP-COF-006', name: 'Roasted Ground Coffee 250g', category: 'Beverages', brand: 'Morning Roast', unit: 'Pack', cost: 2900, price: 4200, stock: 0, reorder: 10, status: 'out_of_stock', batch: 'B-2410F', expiry: '2027-06-30', supplier: 'Bean & Co' },
      { id: 'PRD-1007', sku: 'SUP-DET-007', name: 'Liquid Laundry Detergent 2L', category: 'Household', brand: 'CleanWave', unit: 'Bottle', cost: 2400, price: 3250, stock: 51, reorder: 15, status: 'active', batch: 'B-2503D', expiry: '2028-05-01', supplier: 'Apex Distributors' },
      { id: 'PRD-1008', sku: 'SUP-YOG-008', name: 'Greek Yogurt Plain 500g', category: 'Dairy', brand: 'Harvest Fields', unit: 'Tub', cost: 1100, price: 1550, stock: 8, reorder: 20, status: 'low_stock', batch: 'B-1220Y', expiry: '2026-12-28', supplier: 'Delta Foods Ltd' },
      { id: 'PRD-1009', sku: 'SUP-EGG-009', name: 'Farm Fresh Eggs (30 ct)', category: 'Dairy', brand: 'Green Acres', unit: 'Crate', cost: 4600, price: 5800, stock: 40, reorder: 12, status: 'active', batch: 'B-1228E', expiry: '2027-01-10', supplier: 'Green Acres Farm' },
      { id: 'PRD-1010', sku: 'SUP-WAT-010', name: 'Mineral Water 75cl (24 pack)', category: 'Beverages', brand: 'PureSpring', unit: 'Carton', cost: 1750, price: 2400, stock: 83, reorder: 20, status: 'active', batch: 'B-2501W', expiry: '2028-01-01', supplier: 'Apex Distributors' },
      { id: 'PRD-1011', sku: 'SUP-BUT-011', name: 'Margarine Baking Block 500g', category: 'Bakery', brand: 'Golden Grain', unit: 'Pack', cost: 1250, price: 1700, stock: 34, reorder: 15, status: 'active', batch: 'B-2502M', expiry: '2027-08-15', supplier: 'Lagos Wholesale Co' },
      { id: 'PRD-1012', sku: 'SUP-FLO-012', name: 'All-Purpose Flour 10kg', category: 'Bakery', brand: 'Golden Grain', unit: 'Bag', cost: 8900, price: 11200, stock: 27, reorder: 12, status: 'active', batch: 'B-2503FL', expiry: '2027-10-10', supplier: 'Lagos Wholesale Co' }
    ],
    categories: ['Dairy', 'Grains', 'Pantry', 'Bakery', 'Beverages', 'Household'],
    brands: ['Harvest Fields', 'Golden Grain', 'Suncrest', 'SweetLife', 'In-House', 'Morning Roast', 'CleanWave', 'Green Acres', 'PureSpring'],
    units: ['Bottle', 'Bag', 'Jerrycan', 'Pack', 'Loaf', 'Tub', 'Crate', 'Carton', 'Piece', 'Kg'],
    warehouses: [
      { id: 'WH-01', name: 'Main Warehouse', branch: 'Ikeja Central', type: 'Primary', bins: 24, status: 'active' },
      { id: 'WH-02', name: 'Ikeja Sales Floor', branch: 'Ikeja Central', type: 'Retail', bins: 12, status: 'active' },
      { id: 'WH-03', name: 'Lekki Branch Store', branch: 'Lekki Phase 1', type: 'Retail', bins: 10, status: 'active' },
      { id: 'WH-04', name: 'Cold Room', branch: 'Ikeja Central', type: 'Temperature Controlled', bins: 6, status: 'active' }
    ],
    customers: [
      { id: 'CUS-001', name: 'Adaeze Okafor', phone: '+234 803 111 2233', group: 'Loyalty Gold', points: 1240, debt: 0, purchases: 34, status: 'active' },
      { id: 'CUS-002', name: 'Bisi Adeyemi', phone: '+234 806 444 5566', group: 'Wholesale', points: 480, debt: 84500, purchases: 19, status: 'active' },
      { id: 'CUS-003', name: 'Chidi Nwosu', phone: '+234 809 777 8899', group: 'Regular', points: 210, debt: 0, purchases: 7, status: 'active' },
      { id: 'CUS-004', name: 'Folake Bankole', phone: '+234 817 222 3344', group: 'Loyalty Silver', points: 760, debt: 12300, purchases: 22, status: 'active' },
      { id: 'CUS-005', name: 'Ibrahim Musa', phone: '+234 805 999 1122', group: 'Corporate', points: 3050, debt: 210000, purchases: 41, status: 'active' }
    ],
    suppliers: [
      { id: 'SUP-01', name: 'Delta Foods Ltd', contact: 'Tunde Balogun', phone: '+234 802 555 0191', category: 'Dairy & Grains', orders: 14, balance: 185000, status: 'active' },
      { id: 'SUP-02', name: 'Lagos Wholesale Co', contact: 'Ngozi Eze', phone: '+234 803 555 0822', category: 'Pantry & Baking', orders: 22, balance: 420000, status: 'active' },
      { id: 'SUP-03', name: 'Apex Distributors', contact: 'Segun Adebayo', phone: '+234 806 555 0443', category: 'Household & Beverages', orders: 9, balance: 0, status: 'active' },
      { id: 'SUP-04', name: 'Green Acres Farm', contact: 'Maryam Yusuf', phone: '+234 809 555 0774', category: 'Fresh Produce', orders: 11, balance: 64000, status: 'active' }
    ],
    transactions: [
      { id: 'TXN-8841', date: '2026-12-30 10:42', ref: 'POS-IK-00841', type: 'Sale', branch: 'Ikeja Central', customer: 'Adaeze Okafor', amount: 18450, payment: 'Card', status: 'paid' },
      { id: 'TXN-8840', date: '2026-12-30 10:18', ref: 'POS-IK-00840', type: 'Sale', branch: 'Ikeja Central', customer: 'Walk-in', amount: 6250, payment: 'Cash', status: 'paid' },
      { id: 'TXN-8839', date: '2026-12-30 09:55', ref: 'POS-LK-00392', type: 'Sale', branch: 'Lekki Phase 1', customer: 'Bisi Adeyemi', amount: 47200, payment: 'Bank Transfer', status: 'paid' },
      { id: 'TXN-8838', date: '2026-12-30 09:31', ref: 'POS-IK-00838', type: 'Sale', branch: 'Ikeja Central', customer: 'Chidi Nwosu', amount: 9800, payment: 'Cash', status: 'pending' },
      { id: 'TXN-8837', date: '2026-12-29 18:04', ref: 'POS-LK-00391', type: 'Sale', branch: 'Lekki Phase 1', customer: 'Folake Bankole', amount: 23100, payment: 'Card', status: 'paid' },
      { id: 'TXN-8836', date: '2026-12-29 16:47', ref: 'POS-IK-00836', type: 'Return', branch: 'Ikeja Central', customer: 'Adaeze Okafor', amount: -2650, payment: 'Cash', status: 'completed' },
      { id: 'TXN-8835', date: '2026-12-29 15:12', ref: 'POS-IK-00835', type: 'Sale', branch: 'Ikeja Central', customer: 'Ibrahim Musa', amount: 86400, payment: 'Bank Transfer', status: 'paid' }
    ],
    payments: [
      { id: 'PAY-5001', date: '2026-12-30 10:42', provider: 'Moniepoint', method: 'Card', ref: 'MP-992014', amount: 18450, status: 'confirmed', branch: 'Ikeja Central' },
      { id: 'PAY-5002', date: '2026-12-30 09:55', provider: 'Paystack', method: 'Bank Transfer', ref: 'PSK-441820', amount: 47200, status: 'confirmed', branch: 'Lekki Phase 1' },
      { id: 'PAY-5003', date: '2026-12-30 09:31', provider: 'Moniepoint', method: 'Cash', ref: 'MP-992001', amount: 9800, status: 'pending', branch: 'Ikeja Central' },
      { id: 'PAY-5004', date: '2026-12-29 18:04', provider: 'Flutterwave', method: 'Card', ref: 'FLW-773129', amount: 23100, status: 'confirmed', branch: 'Lekki Phase 1' }
    ],
    salesTrend: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      values: [412000, 468500, 395200, 521800, 604300, 742900, 558600]
    },
    branchPerformance: [
      { name: 'Ikeja Central', sales: 2145600, transactions: 412, target: 92 },
      { name: 'Lekki Phase 1', sales: 1682400, transactions: 318, target: 84 },
      { name: 'Yaba Express', sales: 942700, transactions: 205, target: 67 }
    ]
  };

  /* Demo-only payment records for the Branch Manager collection cards.
     Gateway rows represent money collected through a company payment gateway;
     cash rows remain cash collections. Live mode never uses these fixtures. */
  const demoCollectionPaymentRows = [
    ['Ikeja Central', 'Paystack', 'Card', 12500, 'confirmed'],
    ['Ikeja Central', 'Flutterwave', 'Card', 7600, 'pending'],
    ['Bakery Central', 'Moniepoint', 'Card', 14200, 'confirmed'],
    ['Bakery Central', 'Paystack', 'Bank Transfer', 9600, 'confirmed'],
    ['Bakery Central', 'Flutterwave', 'Card', 1200, 'pending'],
    ['Bakery Central', 'Cash', 'Cash', 8200, 'confirmed'],
    ['Bakery Central', 'Cash', 'Cash', 1200, 'pending'],
    ['Distribution Hub', 'Moniepoint', 'Card', 42000, 'confirmed'],
    ['Distribution Hub', 'Paystack', 'Bank Transfer', 31500, 'confirmed'],
    ['Distribution Hub', 'Flutterwave', 'Card', 5000, 'pending'],
    ['Distribution Hub', 'Cash', 'Cash', 12500, 'confirmed'],
    ['Distribution Hub', 'Cash', 'Cash', 5000, 'pending'],
    ['Boutique Flagship', 'Moniepoint', 'Card', 22800, 'confirmed'],
    ['Boutique Flagship', 'Paystack', 'Card', 15600, 'confirmed'],
    ['Boutique Flagship', 'Flutterwave', 'Bank Transfer', 1800, 'pending'],
    ['Boutique Flagship', 'Cash', 'Cash', 5400, 'confirmed'],
    ['Boutique Flagship', 'Cash', 'Cash', 1800, 'pending'],
    ['Factory Floor', 'Moniepoint', 'Card', 36800, 'confirmed'],
    ['Factory Floor', 'Paystack', 'Card', 18900, 'confirmed'],
    ['Factory Floor', 'Flutterwave', 'Card', 2400, 'pending'],
    ['Factory Floor', 'Cash', 'Cash', 9600, 'confirmed'],
    ['Factory Floor', 'Cash', 'Cash', 2400, 'pending'],
    ['Pharmacy Central', 'Moniepoint', 'Card', 19700, 'confirmed'],
    ['Pharmacy Central', 'Paystack', 'Card', 11400, 'confirmed'],
    ['Pharmacy Central', 'Flutterwave', 'Card', 1500, 'pending'],
    ['Pharmacy Central', 'Cash', 'Cash', 7300, 'confirmed'],
    ['Pharmacy Central', 'Cash', 'Cash', 1500, 'pending']
  ];
  DEMO.demoCollectionPayments = demoCollectionPaymentRows.map((row, index) => ({
    id: 'DEMO-PAY-' + ('00' + (index + 1)).slice(-3),
    ref: 'DEMO-REF-' + ('00' + (index + 1)).slice(-3),
    date: '2026-12-30 12:00',
    branch: row[0], provider: row[1], method: row[2], amount: row[3], status: row[4]
  }));

  function setSession(session) {
    state.session = session;
    save(KEY, session);
  }
  function logout() {
    state.session = null;
    try { localStorage.removeItem(KEY); } catch (_) {}
  }
  function setPref(key, value) {
    state.prefs[key] = value;
    save(PREF, state.prefs);
  }
  function can(permission) {
    if (!state.session) return false;
    const perms = (MIBOS_ROLES[state.session.role] || {}).permissions || [];
    return perms.includes('*') || perms.includes(permission);
  }
  function industry() { return MIBOS_INDUSTRIES[(state.session && state.session.industry) || state.prefs.industry] || MIBOS_INDUSTRIES.supermarket; }
  function canSeeNav(item) {
    if (!state.session) return false;
    return item.roles === '*' || item.roles.includes(state.session.role);
  }

  global.Store = { state, DEMO, setSession, logout, setPref, can, industry, canSeeNav };
})(window);
