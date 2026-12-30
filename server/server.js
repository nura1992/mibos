/* ==========================================================================
   MANAB-IBO Phase 2 — Reference Backend (zero-dependency Node.js)
   --------------------------------------------------------------------------
   Implements the exact HTTP contract the frontend already speaks
   (see docs/PHASE_2_BACKEND_INTEGRATION.md) and serves the static frontend
   from ../public on the same origin.

   This is the executable specification for the Laravel implementation:
   same routes, same JSON shapes ({ data, message?, errors? }), same rules —
   cookie sessions, CSRF double-submit, server-authoritative POS pricing and
   stock, POS sales confirmed only here, payment providers disabled until
   credentials + webhooks exist server-side.

   Run:  node server/server.js        (PORT env, default 8000)
   API:  http://localhost:8000/api/health
   App:  http://localhost:8000/?live=1#/login
   ========================================================================== */
'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DB } = require('./data');
const { sendResetEmail } = require('./mailer');

const PORT = process.env.PORT || 8000;
const HOST = '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const LARAVEL_API_URL = process.env.LARAVEL_API_URL || '';
const LIVE_PREVIEW = process.env.MIBOS_LIVE_PREVIEW === '1';
const laravelApiTarget = LARAVEL_API_URL ? new URL(LARAVEL_API_URL) : null;
if (laravelApiTarget && !['http:', 'https:'].includes(laravelApiTarget.protocol)) {
  throw new Error('LARAVEL_API_URL must use http or https.');
}
const VAT_RATE = 0.075; // illustrative 7.5%, must match POS screen

/* Optional file-backed persistence (Phase 10). When MIBOS_DATA_FILE is set,
 * the mutable store (data + accounts incl. workspaces/password hashes + id
 * sequences) is restored from that JSON file on boot and snapshotted back
 * after every mutating API call. Unset (default): purely in-memory, exactly
 * as before. Sessions and password-reset tokens are intentionally NOT
 * persisted. A corrupt/unreadable store is moved aside (*.corrupt-<ts>) and
 * the backend reseeds instead of failing to boot. */
const STORE_FILE = process.env.MIBOS_DATA_FILE || '';
function loadStoreFile() {
  if (!STORE_FILE) return null;
  try { fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true }); } catch (e) { /* write errors surface on first persist */ }
  if (!fs.existsSync(STORE_FILE)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
    if (!parsed || !parsed.data || !Array.isArray(parsed.data.products) || !Array.isArray(parsed.users)) throw new Error('unexpected store shape');
    return parsed;
  } catch (e) {
    const backup = STORE_FILE + '.corrupt-' + Date.now();
    try { fs.renameSync(STORE_FILE, backup); } catch (err) { /* best effort */ }
    console.error('[store] saved store unreadable (' + e.message + '); moved to ' + backup + ' \u2014 reseeding demo data');
    return null;
  }
}
const restoredStore = loadStoreFile();

/* In-memory stores (Laravel replaces these with the database) ------------- */
const data = restoredStore ? restoredStore.data : structuredClone(DB);
// Business-module fixtures (Phase 6 endpoints; mirror the frontend demo data).
if (!restoredStore) {
data.movements = [
  { productId: 'PRD-1003', delta: -12, reason: 'POS sale TXN-8839', source: 'sale', at: '2026-12-30T09:15:00.000Z' },
  { productId: 'PRD-1001', delta: 48, reason: 'Supplier delivery - Delta Foods Ltd', source: 'adjust', at: '2026-12-29T16:40:00.000Z' },
  { productId: 'PRD-1005', delta: -5, reason: 'POS sale TXN-8837', source: 'sale', at: '2026-12-29T11:02:00.000Z' },
  { productId: 'PRD-1002', delta: 20, reason: 'Stock count correction', source: 'adjust', at: '2026-12-28T15:20:00.000Z' }
].map((m, i) => {
  const prod = data.products.find(x => x.id === m.productId);
  return { id: 'MOV-' + (1004 - i), productId: m.productId, productName: prod ? prod.name : m.productId, delta: m.delta, balanceAfter: prod ? prod.stock : 0, reason: m.reason, source: m.source, at: m.at };
});
data.seedEmployees = [
  { name: 'Funke Ade', role: 'Cashier', branch: 'Ikeja Central', status: 'active' },
  { name: 'Emeka Obi', role: 'Cashier', branch: 'Ikeja Central', status: 'active' },
  { name: 'Halima Sule', role: 'Stock Clerk', branch: 'Ikeja Central', status: 'active' },
  { name: 'Tunde Balogun', role: 'Branch Manager', branch: 'Lekki Phase 1', status: 'active' },
  { name: 'Ngozi Eze', role: 'Accountant', branch: 'Head Office', status: 'active' }
];
data.marketers = [
  { name: 'Adaeze Okafor', target: 500000, achieved: 412000, commission: 20600 },
  { name: 'Bisi Adeyemi', target: 400000, achieved: 398000, commission: 19900 },
  { name: 'Chidi Nwosu', target: 300000, achieved: 154000, commission: 7700 }
].map(m => ({ ...m, progress: Math.round((m.achieved / m.target) * 100) }));
data.batches = [
  { id: 'BK-1230', product: 'Artisan Sourdough Loaf', planned: 120, produced: 96, status: 'processing' },
  { id: 'BK-1229', product: 'Margarine Baking Block 500g', planned: 400, produced: 400, status: 'completed' },
  { id: 'BK-1228', product: 'All-Purpose Flour 10kg (pack)', planned: 200, produced: 150, status: 'processing' }
];
data.deliveries = [
  { id: 'WB-2041', customer: 'Bisi Adeyemi', route: 'Ikeja \u2192 Lekki', operator: 'Segun Adebayo', status: 'processing' },
  { id: 'WB-2040', customer: 'Ibrahim Musa', route: 'Ikeja \u2192 Yaba', operator: 'Maryam Yusuf', status: 'completed' },
  { id: 'WB-2039', customer: 'Folake Bankole', route: 'Lekki \u2192 Ajah', operator: 'Segun Adebayo', status: 'pending' }
];
}
const users = new Map(); // email -> user (passwords only as scrypt hashes)
if (restoredStore) {
  for (const u of restoredStore.users) users.set(String(u.email).toLowerCase(), u);
} else {
  for (const a of data.accounts) users.set(a.email.toLowerCase(), { ...a });
  for (const user of users.values()) {
    user.workspace = {
      branches: user.branch ? [{ name: user.branch }] : [],
      warehouses: (DB.warehouses || []).map(w => ({ name: w.name })),
      staff: [],
      teamSize: null,
      plan: null
    };
  }
}
const sessions = new Map(); // sid -> { email, csrf, createdAt }
const reports = new Map(); // id -> { id, type, format, status, createdAt }
const loginAttempts = new Map(); // ip|email -> { count, resetAt }
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const resetTokens = new Map(); // email -> { hash, expiresAt } (single-use, 1h)
const RESET_TTL_MS = 60 * 60 * 1000;
// Dev-only convenience: the reference backend has no MTA, so the reset token
// is returned in the forgot-password response unless NODE_ENV=production.
// Production (Laravel) delivers it exclusively via the emailed broker link.
const DEV_EXPOSE_RESET_TOKEN = process.env.NODE_ENV !== 'production';
function resetTokenHash(token) { return crypto.createHash('sha256').update(String(token)).digest('hex'); }

/* Workspace records collected during onboarding (branches/warehouses/staff) */
function normalizeNamedList(input) {
  if (typeof input === 'string') return input.split(',').map(s => s.trim()).filter(Boolean).map(name => ({ name }));
  if (Array.isArray(input)) {
    return input.map(item => {
      if (typeof item === 'string') return { name: item.trim() };
      if (item && typeof item === 'object' && typeof item.name === 'string') {
        const out = { name: item.name.trim() };
        if (item.role) out.role = String(item.role);
        if (item.email) out.email = String(item.email);
        return out;
      }
      return null;
    }).filter(x => x && x.name);
  }
  return null; // not provided
}
function mergeNamed(existing, incoming) {
  const key = x => x.name.toLowerCase();
  const map = new Map((existing || []).map(x => [key(x), x]));
  for (const item of incoming) map.set(key(item), Object.assign({}, map.get(key(item)), item));
  return [...map.values()];
}
function workspaceOf(user) {
  const ws = user.workspace || (user.workspace = { branches: [], warehouses: [], staff: [], teamSize: null, plan: null });
  return { branches: ws.branches, warehouses: ws.warehouses, staff: ws.staff, teamSize: ws.teamSize, plan: ws.plan };
}
let txnSeq = 8838;
let productSeq = 1012;
let reportSeq = 100;
let customerSeq = 5;
let supplierSeq = 4;
let batchSeq = 1230;
let deliverySeq = 2041;
let movementSeq = 1004;
/* Resume id sequences above every restored id (Phase 10) so a restarted
 * store never reissues a TXN/MOV/CUS/SUP/BK/WB identifier. */
if (restoredStore) {
  const savedSeq = restoredStore.seq || {};
  const suffixNum = (id, re) => { const m = String(id || '').match(re); return m ? parseInt(m[1], 10) : 0; };
  const maxSuffix = (arr, re) => (arr || []).reduce((mx, x) => Math.max(mx, suffixNum(x && x.id, re)), 0);
  txnSeq = Math.max(savedSeq.txnSeq || 0, maxSuffix(data.transactions, /^TXN-(\d+)$/), txnSeq);
  productSeq = Math.max(savedSeq.productSeq || 0, maxSuffix(data.products, /^PRD-(\d+)$/), productSeq);
  movementSeq = Math.max(savedSeq.movementSeq || 0, maxSuffix(data.movements, /^MOV-(\d+)$/), movementSeq);
  customerSeq = Math.max(savedSeq.customerSeq || 0, maxSuffix(data.customers, /^CUS-0*(\d+)$/), customerSeq);
  supplierSeq = Math.max(savedSeq.supplierSeq || 0, maxSuffix(data.suppliers, /^SUP-0*(\d+)$/), supplierSeq);
  batchSeq = Math.max(savedSeq.batchSeq || 0, maxSuffix(data.batches, /^BK-(\d+)$/), batchSeq);
  deliverySeq = Math.max(savedSeq.deliverySeq || 0, maxSuffix(data.deliveries, /^WB-(\d+)$/), deliverySeq);
}

/* Snapshot the mutable store to MIBOS_DATA_FILE. Called after every
 * mutating API request and once more on graceful shutdown. Atomic replace
 * via temp file + rename. No-op when persistence is disabled. */
function persistStore() {
  if (!STORE_FILE) return;
  const snapshot = {
    version: 1,
    savedAt: new Date().toISOString(),
    seq: { txnSeq, productSeq, customerSeq, supplierSeq, batchSeq, deliverySeq, movementSeq },
    data,
    users: [...users.values()]
  };
  const tmp = STORE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(snapshot));
  fs.renameSync(tmp, STORE_FILE);
}

/* Payment providers: secrets and enablement live server-side only.
   All remain disabled until credentials are configured AND webhook
   verification is implemented — the UI must never claim otherwise. */
const PROVIDERS = [
  { id: 'moniepoint', label: 'Moniepoint', enabled: false, note: 'Awaiting backend configuration' },
  { id: 'paystack', label: 'Paystack', enabled: false, note: 'Awaiting backend configuration' },
  { id: 'flutterwave', label: 'Flutterwave', enabled: false, note: 'Awaiting backend configuration' },
  { id: 'ercaspay', label: 'ERCAS / ErcasPay', enabled: false, note: 'Awaiting backend configuration' },
  { id: 'erranpay', label: 'ErranPay', enabled: false, note: 'Subject to confirmed provider integration' }
];

// Enablement rule: a provider is enabled only when its secret is configured
// server-side AND signature verification (below) exists for it. The UI reads
// this status — it must never claim a provider is live before then.
const PROVIDER_SECRETS = {
  paystack: process.env.PAYSTACK_SECRET_KEY || '',
  flutterwave: process.env.FLUTTERWAVE_SECRET_HASH || '',
  moniepoint: process.env.MONIEPOINT_SECRET_KEY || '',
  ercaspay: process.env.ERCASPAY_SECRET_KEY || '',
  erranpay: process.env.ERRANPAY_SECRET_KEY || ''
};
function providersWithStatus() {
  return PROVIDERS.map(p => {
    const hasVerification = Object.prototype.hasOwnProperty.call(WEBHOOK_PROVIDERS, p.id);
    const enabled = hasVerification && !!PROVIDER_SECRETS[p.id];
    return {
      ...p,
      enabled,
      note: enabled ? 'Webhook verification active' : p.note
    };
  });
}

/* Webhook signature verification per provider (raw-body HMAC).
   Only providers with a documented scheme are listed; others stay
   unconfigured (503) until their spec is confirmed. */
const WEBHOOK_PROVIDERS = {
  paystack: {
    // x-paystack-signature = hex HMAC-SHA512(raw body, secret key)
    verify(headers, raw, secret) {
      const sig = String(headers['x-paystack-signature'] || '').toLowerCase();
      const expected = crypto.createHmac('sha512', secret).update(raw).digest('hex');
      return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    },
    parse(payload) {
      if (!payload || payload.event !== 'charge.success' || !payload.data) return null;
      return { ref: payload.data.reference, amount: typeof payload.data.amount === 'number' ? payload.data.amount / 100 : null };
    }
  },
  flutterwave: {
    // verif-hash header must equal the configured secret hash verbatim
    verify(headers, raw, secret) {
      const sig = String(headers['verif-hash'] || '');
      return sig.length === secret.length && sig.length > 0 && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(secret));
    },
    parse(payload) {
      if (!payload || !payload.data || payload.data.status !== 'successful') return null;
      return { ref: payload.data.tx_ref, amount: typeof payload.data.amount === 'number' ? payload.data.amount : null };
    }
  },
  moniepoint: {
    // HMAC-SHA256 hex over the raw body; header name configurable until
    // confirmed against the live provider dashboard documentation.
    verify(headers, raw, secret) {
      const headerName = (process.env.MONIEPOINT_SIGNATURE_HEADER || 'x-moniepoint-signature').toLowerCase();
      const sig = String(headers[headerName] || '').toLowerCase();
      const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
      return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    },
    parse(payload) {
      const d = payload && (payload.data || payload);
      if (!d) return null;
      const ref = d.transactionReference || d.reference || d.txRef;
      if (!ref) return null;
      const amount = d.amount !== undefined ? Number(String(d.amount).replace(/,/g, '')) : null;
      return { ref, amount: Number.isNaN(amount) ? null : amount };
    }
  }
};

const ROLE_DASHBOARD = {
  owner: 'owner', director: 'director', branch_manager: 'branch_manager', cashier: 'cashier',
  accountant: 'accountant', inventory_controller: 'inventory', warehouse_manager: 'warehouse',
  procurement_officer: 'procurement', marketer: 'marketer', production_manager: 'production',
  delivery_operator: 'logistics', auditor: 'auditor', super_admin: 'super_admin'
};

/* Server-side authorization (Phase 6). The UI hides nav per role, but the
   API enforces independently — a signed-in user must never exceed their
   role by calling endpoints directly. Reads stay open to any authenticated
   user; mutations are role-gated. Mirrored in Laravel by EnsureRole. */
const ROLE_WRITE_PRODUCTS = ['owner', 'director', 'branch_manager', 'inventory_controller', 'warehouse_manager', 'procurement_officer'];
const ROLE_POS = ['owner', 'director', 'branch_manager', 'cashier'];
const ROLE_REPORTS = ['owner', 'director', 'branch_manager', 'accountant', 'auditor', 'inventory_controller'];
const ROLE_WRITE_CUSTOMERS = ['owner', 'director', 'branch_manager', 'accountant'];
const ROLE_WRITE_SUPPLIERS = ['owner', 'director', 'branch_manager', 'procurement_officer', 'accountant'];
const ROLE_WRITE_EMPLOYEES = ['owner', 'director', 'branch_manager'];
const ROLE_WORKSPACE = ['owner', 'director', 'branch_manager']; // workspace branch/warehouse admin
const ROLE_WRITE_PRODUCTION = ['owner', 'director', 'branch_manager', 'production_manager'];
const ROLE_WRITE_LOGISTICS = ['owner', 'director', 'branch_manager', 'delivery_operator'];

function sessionUser(req) {
  const s = getSession(req);
  return s ? users.get(s.email) : null;
}
function requireRole(req, res, allowed) {
  const user = sessionUser(req);
  if (!user || !allowed.includes(user.role)) {
    sendJson(res, 403, { message: 'This action is unauthorized.' });
    return false;
  }
  return true;
}

const STAFF = [
  ['Funke Ade', 'Cashier', 'Ikeja Central', 'active'], ['Emeka Obi', 'Cashier', 'Ikeja Central', 'active'],
  ['Halima Sule', 'Stock Clerk', 'Ikeja Central', 'active'], ['Tunde Balogun', 'Branch Manager', 'Lekki Phase 1', 'active'],
  ['Ngozi Eze', 'Accountant', 'Head Office', 'active']
];
const MARKETERS = [
  ['Adaeze Okafor', 500000, 412000, 20600], ['Bisi Adeyemi', 400000, 398000, 19900], ['Chidi Nwosu', 300000, 154000, 7700]
];
const BATCHES = [
  ['BK-1230', 'Artisan Sourdough Loaf', 120, 96, 'processing'], ['BK-1229', 'Margarine Baking Block 500g', 400, 400, 'completed'],
  ['BK-1228', 'All-Purpose Flour 10kg (pack)', 200, 150, 'processing']
];
const REPORT_TYPES = ['sales', 'inventory', 'profitLoss', 'expenses', 'cashflow', 'customers', 'suppliers', 'employees', 'commissions', 'production', 'branches'];

/* Helpers ------------------------------------------------------------------ */
const rnd = n => crypto.randomBytes(n).toString('hex');
const round2 = n => Math.round(n * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);

function sendJson(res, status, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...headers });
  // HEAD health checks: headers only, no body.
  res.end(res.req && res.req.method === 'HEAD' ? undefined : body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 1024 * 1024) { reject(new Error('Body too large')); req.destroy(); } chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(new Error('Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}
function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(part => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}
function getSession(req) {
  const sid = cookies(req).mibos_session;
  return sid ? sessions.get(sid) || null : null;
}
function requireAuth(req, res) {
  const s = getSession(req);
  if (!s) { sendJson(res, 401, { message: 'Unauthenticated. Please sign in.' }); return null; }
  return s;
}
function csrfValid(req, session) {
  const header = req.headers['x-csrf-token'] || '';
  if (!header) return false;
  if (session && header === session.csrf) return true;
  const c = cookies(req).mibos_csrf;
  return !!c && header === c;
}
function requireCsrf(req, res, session) {
  if (!csrfValid(req, session)) { sendJson(res, 419, { message: 'CSRF token mismatch.' }); return false; }
  return true;
}
function hashPassword(password) {
  const salt = rnd(16);
  return { salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') };
}
function verifyPassword(user, password) {
  if (!user || typeof password !== 'string') return false;
  const candidate = crypto.scryptSync(password, user.passwordSalt, 64);
  const stored = Buffer.from(user.passwordHash, 'hex');
  return candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);
}
const profile = u => ({ name: u.name, email: u.email, role: u.role, branch: u.branch, industry: u.industry, business: u.business });
const validationError = (res, errors, message = 'The given data was invalid.') => sendJson(res, 422, { message, errors });
function productStatus(p) { return p.stock <= 0 ? 'out_of_stock' : p.stock <= (p.reorder || 0) ? 'low_stock' : 'active'; }
function validateProduct(body, existing = {}) {
  const errors = {};
  const name = body.name !== undefined ? String(body.name).trim() : existing.name;
  if (!name) errors.name = ['Product name is required.'];
  const num = (field, fallback, min = 0) => {
    const v = body[field] !== undefined ? Number(body[field]) : fallback;
    if (Number.isNaN(v) || v < min) errors[field] = [`${field} must be a number >= ${min}.`];
    return v;
  };
  const out = { ...existing, name };
  for (const f of ['category', 'brand', 'unit', 'supplier', 'sku', 'batch', 'expiry']) if (body[f] !== undefined) out[f] = body[f];
  out.cost = num('cost', existing.cost || 0);
  out.price = num('price', existing.price || 0);
  out.stock = Math.trunc(num('stock', existing.stock || 0));
  out.reorder = Math.trunc(num('reorder', existing.reorder || 0));
  if (!out.category) out.category = 'Pantry';
  if (!out.unit) out.unit = 'Piece';
  if (!out.sku) out.sku = 'SKU-' + rnd(3).toUpperCase();
  out.status = productStatus(out);
  return { errors, out };
}
function csvEscape(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
const toCsv = rows => rows.map(r => r.map(csvEscape).join(',')).join('\n') + '\n';

function reportCsv(type) {
  switch (type) {
    case 'sales': return toCsv([['Reference', 'Date', 'Customer', 'Branch', 'Amount (NGN)', 'Status'],
      ...data.transactions.map(t => [t.ref, t.date, t.customer, t.branch, t.amount, t.status])]);
    case 'inventory': return toCsv([['ID', 'Name', 'SKU', 'Category', 'Brand', 'Cost', 'Price', 'Stock', 'Unit', 'Batch', 'Expiry', 'Status'],
      ...data.products.map(p => [p.id, p.name, p.sku, p.category, p.brand, p.cost, p.price, p.stock, p.unit, p.batch || '', p.expiry || '', p.status])]);
    case 'customers': return toCsv([['ID', 'Name', 'Phone', 'Group', 'Loyalty points', 'Debt (NGN)', 'Purchases', 'Status'],
      ...data.customers.map(c => [c.id, c.name, c.phone, c.group, c.points, c.debt, c.purchases, c.status])]);
    case 'suppliers': return toCsv([['ID', 'Name', 'Contact', 'Phone', 'Category', 'Orders', 'Balance owed (NGN)', 'Status'],
      ...data.suppliers.map(s => [s.id, s.name, s.contact, s.phone, s.category, s.orders, s.balance, s.status])]);
    case 'branches': return toCsv([['Branch', 'Sales (NGN)', 'Transactions', 'Target %'],
      ...data.branchPerformance.map(b => [b.name, b.sales, b.transactions, b.target])]);
    case 'employees': return toCsv([['Employee', 'Role', 'Branch', 'Status'], ...STAFF]);
    case 'commissions': return toCsv([['Marketer', 'Target (NGN)', 'Achieved (NGN)', 'Commission (NGN)'],
      ...MARKETERS.map(m => [m[0], m[1], m[2], m[3]])]);
    case 'production': return toCsv([['Batch', 'Product', 'Planned', 'Produced', 'Status'], ...BATCHES]);
    case 'profitLoss': case 'expenses': case 'cashflow': {
      const income = round2(data.transactions.reduce((a, t) => a + (t.amount > 0 ? t.amount : 0), 0));
      const count = data.transactions.length;
      return toCsv([['Metric', 'Amount (NGN)', 'Note'],
        ['Recorded income (sampled transactions)', income, 'From transactions register'],
        ['Transaction count', count, ''],
        ['VAT rate applied at POS', '7.5%', 'Illustrative'],
        ['Generated at', new Date().toISOString(), 'MANAB-IBO reference backend']]);
    }
    default: return toCsv([['Report', type], ['Generated at', new Date().toISOString()]]);
  }
}

/* API routing -------------------------------------------------------------- */
async function handleApi(req, res, url) {
  const method = req.method;
  const pathName = url.pathname;
  const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);

  if (pathName === '/api/health' && (method === 'GET' || method === 'HEAD')) {
    return sendJson(res, 200, { data: { status: 'ok', mode: 'phase2-reference-backend', version: '2.0.0', time: new Date().toISOString() } });
  }

  if (pathName === '/api/csrf-token' && method === 'GET') {
    const token = rnd(24);
    return sendJson(res, 200, { data: { csrfToken: token }, csrfToken: token },
      { 'Set-Cookie': `mibos_csrf=${token}; Path=/; SameSite=Lax` });
  }

  /* --- Auth --- */
  if (pathName === '/api/auth/register' && method === 'POST') {
    if (!requireCsrf(req, res, getSession(req))) return;
    const b = await readBody(req).catch(() => null);
    if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
    const errors = {};
    if (!b.name || !String(b.name).trim()) errors.name = ['Name is required.'];
    if (!b.email || !/@/.test(b.email)) errors.email = ['A valid email is required.'];
    if (!b.password || String(b.password).length < 8) errors.password = ['Password must be at least 8 characters.'];
    if (Object.keys(errors).length) return validationError(res, errors);
    const email = String(b.email).toLowerCase();
    if (users.has(email)) return validationError(res, { email: ['This email is already registered.'] });
    const { salt, hash } = hashPassword(String(b.password));
    const user = { name: String(b.name).trim(), email, role: 'owner', branch: b.branch || 'Head Office', industry: b.industry || 'supermarket', business: b.business || 'Demo Enterprise Ltd', passwordSalt: salt, passwordHash: hash };
    users.set(email, user);
    return sendJson(res, 201, { data: profile(user) });
  }

  if (pathName === '/api/auth/login' && method === 'POST') {
    if (!requireCsrf(req, res, getSession(req))) return;
    const b = await readBody(req).catch(() => null);
    if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
    const rateKey = `${req.socket.remoteAddress || ''}|${String(b.email || '').toLowerCase()}`;
    const now = Date.now();
    const attempts = loginAttempts.get(rateKey);
    if (attempts && attempts.count >= LOGIN_MAX_ATTEMPTS && now < attempts.resetAt) {
      return sendJson(res, 429, { message: 'Too many login attempts. Please try again later.' }, { 'Retry-After': String(Math.ceil((attempts.resetAt - now) / 1000)) });
    }
    const user = users.get(String(b.email || '').toLowerCase());
    if (!user || !verifyPassword(user, b.password)) {
      const rec = !attempts || now >= attempts.resetAt ? { count: 0, resetAt: now + LOGIN_WINDOW_MS } : attempts;
      rec.count += 1;
      loginAttempts.set(rateKey, rec);
      return sendJson(res, 401, { message: 'These credentials do not match our records.' });
    }
    loginAttempts.delete(rateKey);
    const sid = rnd(32); const csrf = rnd(24);
    sessions.set(sid, { email: user.email, csrf, createdAt: Date.now() });
    return sendJson(res, 200, { data: profile(user), csrfToken: csrf }, {
      'Set-Cookie': [`mibos_session=${sid}; HttpOnly; Path=/; SameSite=Lax`, `mibos_csrf=${csrf}; Path=/; SameSite=Lax`]
    });
  }

  if (pathName === '/api/auth/logout' && method === 'POST') {
    const s = requireAuth(req, res); if (!s) return;
    if (!requireCsrf(req, res, s)) return;
    await readBody(req).catch(() => ({}));
    const sid = cookies(req).mibos_session;
    if (sid) sessions.delete(sid);
    return sendJson(res, 200, { data: { ok: true } }, { 'Set-Cookie': 'mibos_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0' });
  }

  if (pathName === '/api/auth/me' && method === 'GET') {
    const s = requireAuth(req, res); if (!s) return;
    return sendJson(res, 200, { data: profile(users.get(s.email)) });
  }

  if (pathName === '/api/auth/me' && method === 'PATCH') {
    const s = requireAuth(req, res); if (!s) return;
    if (!requireCsrf(req, res, s)) return;
    const b = await readBody(req).catch(() => null);
    if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
    const user = users.get(s.email);
    for (const f of ['name', 'business', 'industry', 'branch']) if (typeof b[f] === 'string' && b[f].trim() !== '') user[f] = b[f].trim();
    return sendJson(res, 200, { data: profile(user) });
  }

  if (pathName === '/api/onboarding/complete' && method === 'POST') {
    const s = requireAuth(req, res); if (!s) return;
    if (!requireCsrf(req, res, s)) return;
    const b = await readBody(req).catch(() => null);
    if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
    const user = users.get(s.email);
    const ws = workspaceOf(user) && user.workspace;
    if (typeof b.business === 'string' && b.business.trim() !== '') user.business = b.business.trim();
    if (typeof b.industry === 'string' && b.industry.trim() !== '') user.industry = b.industry.trim();
    const branches = normalizeNamedList(b.branches);
    if (branches) {
      ws.branches = mergeNamed(ws.branches, branches);
      if (branches.length) user.branch = branches[0].name;
    }
    const warehouses = normalizeNamedList(b.warehouses);
    if (warehouses) ws.warehouses = mergeNamed(ws.warehouses, warehouses);
    if (Array.isArray(b.staff)) ws.staff = mergeNamed(ws.staff, normalizeNamedList(b.staff) || []);
    if (typeof b.teamSize === 'string' && b.teamSize.trim() !== '') ws.teamSize = b.teamSize.trim();
    else if (typeof b.staff === 'string' && b.staff.trim() !== '') ws.teamSize = b.staff.trim();
    if (typeof b.plan === 'string' && b.plan.trim() !== '') ws.plan = b.plan.trim();
    return sendJson(res, 200, { data: profile(user), workspace: workspaceOf(user) });
  }

  if (pathName === '/api/workspace' && method === 'GET') {
    const s = requireAuth(req, res); if (!s) return;
    return sendJson(res, 200, { data: workspaceOf(users.get(s.email)) });
  }

  // Workspace branch/warehouse management (Phase 7; workspace admins only)
  const wsBranchDel = pathName.match(/^\/api\/workspace\/branches\/(.+)$/);
  const wsWarehouseDel = pathName.match(/^\/api\/workspace\/warehouses\/(.+)$/);
  if ((pathName === '/api/workspace/branches' && method === 'POST') || (wsBranchDel && method === 'DELETE')) {
    const s = requireAuth(req, res); if (!s) return;
    if (!requireCsrf(req, res, s)) return;
    if (!requireRole(req, res, ROLE_WORKSPACE)) return;
    const user = users.get(s.email);
    workspaceOf(user);
    if (method === 'POST') {
      const b = await readBody(req).catch(() => null);
      if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      if (typeof b.name !== 'string' || !b.name.trim()) return validationError(res, { name: ['Branch name is required.'] });
      const branch = { name: b.name.trim() };
      if (typeof b.address === 'string' && b.address.trim()) branch.address = b.address.trim();
      user.workspace.branches = mergeNamed(user.workspace.branches, [branch]);
      return sendJson(res, 201, { data: workspaceOf(user) });
    }
    const name = decodeURIComponent(wsBranchDel[1]);
    const before = user.workspace.branches.length;
    user.workspace.branches = user.workspace.branches.filter(x => x.name !== name);
    if (user.workspace.branches.length === before) return sendJson(res, 404, { message: 'Branch not found.' });
    return sendJson(res, 200, { data: workspaceOf(user) });
  }
  if ((pathName === '/api/workspace/warehouses' && method === 'POST') || (wsWarehouseDel && method === 'DELETE')) {
    const s = requireAuth(req, res); if (!s) return;
    if (!requireCsrf(req, res, s)) return;
    if (!requireRole(req, res, ROLE_WORKSPACE)) return;
    const user = users.get(s.email);
    workspaceOf(user);
    if (method === 'POST') {
      const b = await readBody(req).catch(() => null);
      if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      if (typeof b.name !== 'string' || !b.name.trim()) return validationError(res, { name: ['Warehouse name is required.'] });
      user.workspace.warehouses = mergeNamed(user.workspace.warehouses, [{ name: b.name.trim() }]);
      return sendJson(res, 201, { data: workspaceOf(user) });
    }
    const name = decodeURIComponent(wsWarehouseDel[1]);
    const before = user.workspace.warehouses.length;
    user.workspace.warehouses = user.workspace.warehouses.filter(x => x.name !== name);
    if (user.workspace.warehouses.length === before) return sendJson(res, 404, { message: 'Warehouse not found.' });
    return sendJson(res, 200, { data: workspaceOf(user) });
  }

  // Workspace team members (Phase 8; workspace admins only)
  const wsStaffDel = pathName.match(/^\/api\/workspace\/staff\/(.+)$/);
  if ((pathName === '/api/workspace/staff' && method === 'POST') || (wsStaffDel && method === 'DELETE')) {
    const s = requireAuth(req, res); if (!s) return;
    if (!requireCsrf(req, res, s)) return;
    if (!requireRole(req, res, ROLE_WORKSPACE)) return;
    const user = users.get(s.email);
    workspaceOf(user);
    if (method === 'POST') {
      const b = await readBody(req).catch(() => null);
      if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      if (typeof b.name !== 'string' || !b.name.trim()) return validationError(res, { name: ['Team member name is required.'] });
      const member = { name: b.name.trim() };
      if (typeof b.role === 'string' && b.role.trim()) member.role = b.role.trim();
      if (typeof b.email === 'string' && b.email.trim()) member.email = b.email.trim().toLowerCase();
      user.workspace.staff = mergeNamed(user.workspace.staff, [member]);
      return sendJson(res, 201, { data: workspaceOf(user) });
    }
    const name = decodeURIComponent(wsStaffDel[1]);
    const before = user.workspace.staff.length;
    user.workspace.staff = user.workspace.staff.filter(x => x.name !== name);
    if (user.workspace.staff.length === before) return sendJson(res, 404, { message: 'Team member not found.' });
    return sendJson(res, 200, { data: workspaceOf(user) });
  }

  if (pathName === '/api/auth/forgot-password' && method === 'POST') {
    if (!requireCsrf(req, res, getSession(req))) return;
    const b = await readBody(req).catch(() => ({}));
    const email = String(b.email || '').toLowerCase();
    const responseData = { ok: true };
    if (users.has(email)) {
      const token = crypto.randomBytes(32).toString('hex');
      resetTokens.set(email, { hash: resetTokenHash(token), expiresAt: Date.now() + RESET_TTL_MS });
      try { await sendResetEmail({ to: email, token }); } catch (e) { console.error('[mailer]', e.message); }
      // Dev-only (no MTA in the reference backend): returned unless NODE_ENV=production.
      // In production the token is delivered exclusively via the emailed reset link.
      if (DEV_EXPOSE_RESET_TOKEN) responseData.resetToken = token;
    }
    // Enumeration-safe: identical response whether or not the account exists.
    return sendJson(res, 200, { message: 'If an account exists for that email, a password reset link has been sent.', data: responseData });
  }

  if (pathName === '/api/auth/reset-password' && method === 'POST') {
    if (!requireCsrf(req, res, getSession(req))) return;
    const b = await readBody(req).catch(() => null);
    if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
    if (!b.password || String(b.password).length < 8) return validationError(res, { password: ['Password must be at least 8 characters.'] });
    const resetEmail = String(b.email || '').toLowerCase();
    const user = users.get(resetEmail);
    if (!user) return validationError(res, { email: ['No account found for that email.'] });
    const rec = resetTokens.get(resetEmail);
    const provided = resetTokenHash(b.token || '');
    const tokenValid = !!rec && Date.now() < rec.expiresAt && provided.length === rec.hash.length
      && crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(rec.hash));
    if (!tokenValid) return validationError(res, { token: ['This password reset token is invalid or has expired.'] });
    resetTokens.delete(resetEmail); // single-use
    const { salt, hash } = hashPassword(String(b.password));
    user.passwordSalt = salt; user.passwordHash = hash;
    return sendJson(res, 200, { message: 'Password has been reset. Please sign in.', data: { ok: true } });
  }

  /* --- Payment webhooks: provider-to-server, signature-verified, no session/CSRF --- */
  const webhookMatch = pathName.match(/^\/api\/payments\/webhook\/([a-z]+)$/);
  if (webhookMatch && method === 'POST') {
    const providerId = webhookMatch[1];
    const spec = WEBHOOK_PROVIDERS[providerId];
    const secret = PROVIDER_SECRETS[providerId] || '';
    if (!spec || !secret) return sendJson(res, 503, { message: 'Payment provider not configured.' });
    const raw = await readRawBody(req);
    if (!spec.verify(req.headers, raw, secret)) return sendJson(res, 401, { message: 'Invalid webhook signature.' });
    let payload = null;
    try { payload = JSON.parse(raw.toString('utf8')); } catch (e) { return sendJson(res, 400, { message: 'Invalid webhook payload.' }); }
    const parsed = spec.parse(payload);
    if (!parsed || !parsed.ref) return sendJson(res, 200, { received: true, ignored: true });
    const payment = data.payments.find(pay => pay.ref === parsed.ref);
    if (!payment) return sendJson(res, 200, { received: true, ignored: true });
    if (parsed.amount !== null && Math.abs(parsed.amount - payment.amount) > 0.005) {
      return sendJson(res, 422, { message: 'Webhook amount does not match the recorded payment.' });
    }
    payment.status = 'confirmed';
    return sendJson(res, 200, { received: true, status: 'confirmed', ref: parsed.ref });
  }

  /* --- Everything below requires a session --- */
  const needsApi = pathName.startsWith('/api/');
  if (!needsApi) return false;
  const session = requireAuth(req, res); if (!session) return true;
  if (mutating && !requireCsrf(req, res, session)) return true;

  const seg = pathName.split('/').filter(Boolean); // ['api', ...]

  if (seg[1] === 'products') {
    if (method === 'GET' && seg.length === 2) {
      const q = (url.searchParams.get('q') || '').toLowerCase();
      const cat = url.searchParams.get('category'); const st = url.searchParams.get('status');
      let rows = data.products;
      if (q) rows = rows.filter(p => `${p.name} ${p.sku} ${p.brand} ${p.supplier}`.toLowerCase().includes(q));
      if (cat) rows = rows.filter(p => p.category === cat);
      if (st) rows = rows.filter(p => p.status === st);
      return sendJson(res, 200, { data: rows.map(p => ({ ...p })) });
    }
    if (method === 'POST' && seg.length === 2) {
      if (!requireRole(req, res, ROLE_WRITE_PRODUCTS)) return;
      const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      const { errors, out } = validateProduct(b);
      if (Object.keys(errors).length) return validationError(res, errors);
      out.id = 'PRD-' + (++productSeq);
      data.products.unshift(out);
      return sendJson(res, 201, { data: out });
    }
    const id = seg[2];
    const idx = data.products.findIndex(p => p.id === id);
    if (method === 'GET' && seg.length === 3) {
      if (idx < 0) return sendJson(res, 404, { message: 'Product not found.' });
      return sendJson(res, 200, { data: { ...data.products[idx] } });
    }
    if (method === 'PUT' && seg.length === 3) {
      if (!requireRole(req, res, ROLE_WRITE_PRODUCTS)) return;
      if (idx < 0) return sendJson(res, 404, { message: 'Product not found.' });
      const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      const { errors, out } = validateProduct(b, data.products[idx]);
      if (Object.keys(errors).length) return validationError(res, errors);
      data.products[idx] = out;
      return sendJson(res, 200, { data: out });
    }
    if (method === 'DELETE' && seg.length === 3) {
      if (!requireRole(req, res, ROLE_WRITE_PRODUCTS)) return;
      if (idx < 0) return sendJson(res, 404, { message: 'Product not found.' });
      data.products.splice(idx, 1);
      return sendJson(res, 200, { data: { id, deleted: true } });
    }
  }

  if (seg[1] === 'inventory' && seg[2] === 'movements' && method === 'GET') {
    const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') || '50', 10) || 50));
    const offset = Math.max(0, parseInt(url.searchParams.get('offset') || '0', 10) || 0);
    return sendJson(res, 200, { data: data.movements.slice(offset, offset + limit), meta: { total: data.movements.length, limit, offset } });
  }
  if (seg[1] === 'inventory' && seg[2] === 'overview' && method === 'GET') {
    return sendJson(res, 200, { data: { products: data.products, warehouses: data.warehouses } });
  }
  if (seg[1] === 'inventory' && seg[2] === 'adjust' && method === 'POST') {
    if (!requireRole(req, res, ROLE_WRITE_PRODUCTS)) return;
    const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
    const p = data.products.find(x => x.id === b.id);
    if (!p) return sendJson(res, 404, { message: 'Product not found.' });
    const next = p.stock + Math.trunc(Number(b.delta) || 0);
    if (next < 0) return validationError(res, { delta: ['Adjustment would make stock negative.'] });
    p.stock = next; p.status = productStatus(p);
    data.movements.unshift({ id: 'MOV-' + (++movementSeq), productId: p.id, productName: p.name, delta: Math.trunc(Number(b.delta) || 0), balanceAfter: next, reason: (typeof b.reason === 'string' && b.reason.trim()) ? b.reason.trim() : 'Manual adjustment', source: 'adjust', at: new Date().toISOString() });
    return sendJson(res, 200, { data: { ...p } });
  }

  if (seg[1] === 'customers') {
    if (method === 'GET') return sendJson(res, 200, { data: data.customers });
    if (method === 'POST') {
      if (!requireRole(req, res, ROLE_WRITE_CUSTOMERS)) return;
      const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      if (typeof b.name !== 'string' || !b.name.trim()) return validationError(res, { name: ['Customer name is required.'] });
      const customer = {
        id: 'CUS-' + String(++customerSeq).padStart(3, '0'),
        name: b.name.trim(),
        phone: typeof b.phone === 'string' ? b.phone : '',
        group: typeof b.group === 'string' && b.group.trim() ? b.group.trim() : 'Retail',
        points: Math.trunc(Number(b.points) || 0),
        debt: round2(Number(b.debt) || 0),
        purchases: Math.trunc(Number(b.purchases) || 0),
        status: typeof b.status === 'string' && b.status ? b.status : 'active'
      };
      data.customers.unshift(customer);
      return sendJson(res, 201, { data: customer });
    }
    if (method === 'PUT' && seg[2]) {
      if (!requireRole(req, res, ROLE_WRITE_CUSTOMERS)) return;
      const idx = data.customers.findIndex(c => c.id === seg[2]);
      if (idx < 0) return sendJson(res, 404, { message: 'Customer not found.' });
      const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      const cur = data.customers[idx];
      if (typeof b.name === 'string' && b.name.trim()) cur.name = b.name.trim();
      for (const f of ['phone', 'group', 'status']) if (typeof b[f] === 'string') cur[f] = b[f];
      if (b.points !== undefined) cur.points = Math.trunc(Number(b.points) || 0);
      if (b.debt !== undefined) cur.debt = round2(Number(b.debt) || 0);
      if (b.purchases !== undefined) cur.purchases = Math.trunc(Number(b.purchases) || 0);
      return sendJson(res, 200, { data: cur });
    }
    if (method === 'DELETE' && seg[2]) {
      if (!requireRole(req, res, ROLE_WRITE_CUSTOMERS)) return;
      const idx = data.customers.findIndex(c => c.id === seg[2]);
      if (idx < 0) return sendJson(res, 404, { message: 'Customer not found.' });
      data.customers.splice(idx, 1);
      return sendJson(res, 200, { data: { id: seg[2], deleted: true } });
    }
  }

  if (seg[1] === 'suppliers') {
    if (method === 'GET') return sendJson(res, 200, { data: data.suppliers });
    if (method === 'POST') {
      if (!requireRole(req, res, ROLE_WRITE_SUPPLIERS)) return;
      const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      if (typeof b.name !== 'string' || !b.name.trim()) return validationError(res, { name: ['Supplier name is required.'] });
      const supplier = {
        id: 'SUP-' + String(++supplierSeq).padStart(2, '0'),
        name: b.name.trim(),
        contact: typeof b.contact === 'string' ? b.contact : '',
        phone: typeof b.phone === 'string' ? b.phone : '',
        category: typeof b.category === 'string' ? b.category : '',
        orders: Math.trunc(Number(b.orders) || 0),
        balance: round2(Number(b.balance) || 0),
        status: typeof b.status === 'string' && b.status ? b.status : 'active'
      };
      data.suppliers.unshift(supplier);
      return sendJson(res, 201, { data: supplier });
    }
    if (method === 'PUT' && seg[2]) {
      if (!requireRole(req, res, ROLE_WRITE_SUPPLIERS)) return;
      const idx = data.suppliers.findIndex(s2 => s2.id === seg[2]);
      if (idx < 0) return sendJson(res, 404, { message: 'Supplier not found.' });
      const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      const cur = data.suppliers[idx];
      if (typeof b.name === 'string' && b.name.trim()) cur.name = b.name.trim();
      for (const f of ['contact', 'phone', 'category', 'status']) if (typeof b[f] === 'string') cur[f] = b[f];
      if (b.orders !== undefined) cur.orders = Math.trunc(Number(b.orders) || 0);
      if (b.balance !== undefined) cur.balance = round2(Number(b.balance) || 0);
      return sendJson(res, 200, { data: cur });
    }
    if (method === 'DELETE' && seg[2]) {
      if (!requireRole(req, res, ROLE_WRITE_SUPPLIERS)) return;
      const idx = data.suppliers.findIndex(s2 => s2.id === seg[2]);
      if (idx < 0) return sendJson(res, 404, { message: 'Supplier not found.' });
      data.suppliers.splice(idx, 1);
      return sendJson(res, 200, { data: { id: seg[2], deleted: true } });
    }
  }

  if (seg[1] === 'payments') {
    if (seg[2] === 'transactions' && method === 'GET') return sendJson(res, 200, { data: data.payments, providers: providersWithStatus() });
    if (seg[2] === 'providers' && method === 'GET') return sendJson(res, 200, { data: providersWithStatus() });
  }

  if (seg[1] === 'dashboard' && method === 'GET') {
    const role = seg[2] || 'owner';
    return sendJson(res, 200, { data: { role, variant: ROLE_DASHBOARD[role] || 'owner', trend: data.salesTrend, branches: data.branchPerformance, transactions: data.transactions } });
  }

  if (seg[1] === 'pos' && seg[2] === 'sales' && method === 'POST') {
    if (!requireRole(req, res, ROLE_POS)) return;
    const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
    if (!Array.isArray(b.items) || !b.items.length) return validationError(res, { items: ['At least one item is required.'] });
    const errors = {}; const lines = []; let subtotal = 0;
    for (const item of b.items) {
      const p = data.products.find(x => x.id === item.id);
      if (!p) { errors.items = [`Unknown product: ${item.id}`]; break; }
      const qty = Math.trunc(Number(item.qty) || 0);
      if (qty < 1) { errors.items = [`Quantity must be at least 1 for ${p.name}.`]; break; }
      if (p.stock < qty) { errors.items = [`Insufficient stock for ${p.name} (available ${p.stock}).`]; break; }
      subtotal += p.price * qty; // server price is authoritative
      lines.push({ product: p, qty });
    }
    if (Object.keys(errors).length) return validationError(res, errors, 'Sale could not be confirmed.');
    const id = 'TXN-' + (++txnSeq);
    for (const { product, qty } of lines) {
      product.stock -= qty; product.status = productStatus(product);
      data.movements.unshift({ id: 'MOV-' + (++movementSeq), productId: product.id, productName: product.name, delta: -qty, balanceAfter: product.stock, reason: 'POS sale ' + id, source: 'sale', ref: id, at: new Date().toISOString() });
    }
    const tax = round2(subtotal * VAT_RATE); const total = round2(subtotal + tax);
    const sale = {
      id, localId: b.localId || null, customer: b.customer || 'Walk-in customer', branch: b.branch || 'Ikeja Central',
      paymentMethod: b.paymentMethod || 'Cash',
      items: lines.map(({ product, qty }) => ({ id: product.id, name: product.name, qty, price: product.price })),
      subtotal: round2(subtotal), tax, total, status: 'confirmed', confirmedByServer: true, createdAt: new Date().toISOString()
    };
    data.transactions.unshift({ ref: id, date: today(), customer: sale.customer, branch: sale.branch, amount: total, payment: sale.paymentMethod, status: 'confirmed' });
    data.payments.unshift({ id: 'PAY-' + txnSeq, date: today(), provider: sale.paymentMethod === 'Card' ? 'Paystack' : sale.paymentMethod, method: sale.paymentMethod, ref: id, amount: total, status: 'pending', branch: sale.branch });
    return sendJson(res, 201, { data: sale });
  }

  if (seg[1] === 'reports') {
    if (seg[2] === 'generate' && method === 'POST') {
      if (!requireRole(req, res, ROLE_REPORTS)) return;
      const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      if (!REPORT_TYPES.includes(b.type)) return validationError(res, { type: ['Unknown report type.'] });
      const report = { id: 'RPT-' + (++reportSeq) + rnd(2).toUpperCase(), type: b.type, format: b.format === 'json' ? 'json' : 'csv', status: 'ready', createdAt: new Date().toISOString() };
      reports.set(report.id, report);
      return sendJson(res, 201, { data: report });
    }
    if (seg[3] === 'download' && method === 'GET') {
      if (!requireRole(req, res, ROLE_REPORTS)) return;
      const report = reports.get(seg[2]);
      if (!report) return sendJson(res, 404, { message: 'Report not found.' });
      if (report.format === 'json') return sendJson(res, 200, { data: { type: report.type, generatedAt: report.createdAt, transactions: data.transactions } });
      const csv = reportCsv(report.type);
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${report.type}-report.csv"`, 'Cache-Control': 'no-store' });
      return res.end(csv);
    }
  }

  /* --- Business modules (Phase 6): employees / marketing / production / logistics --- */
  if (seg[1] === 'employees') {
    const me = sessionUser(req);
    if (method === 'GET') {
      const mine = ((me && me.workspace && me.workspace.staff) || []).map(s => ({
        name: s.name,
        role: s.role || 'Staff',
        branch: s.branch || (me && me.branch) || 'Head Office',
        status: s.status || 'active'
      }));
      const byName = new Map(data.seedEmployees.map(e => [e.name.toLowerCase(), e]));
      for (const m of mine) if (!byName.has(m.name.toLowerCase())) byName.set(m.name.toLowerCase(), m);
      return sendJson(res, 200, { data: [...byName.values()] });
    }
    if (method === 'POST') {
      if (!requireRole(req, res, ROLE_WRITE_EMPLOYEES)) return;
      const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      if (typeof b.name !== 'string' || !b.name.trim()) return validationError(res, { name: ['Employee name is required.'] });
      workspaceOf(me);
      const member = {
        name: b.name.trim(),
        role: typeof b.role === 'string' && b.role.trim() ? b.role.trim() : 'Staff',
        branch: typeof b.branch === 'string' && b.branch.trim() ? b.branch.trim() : me.branch,
        ...(typeof b.email === 'string' && b.email.trim() ? { email: b.email.trim() } : {})
      };
      me.workspace.staff = mergeNamed(me.workspace.staff, [member]);
      return sendJson(res, 201, { data: member });
    }
  }

  if (seg[1] === 'marketing' && seg[2] === 'marketers' && method === 'GET') {
    return sendJson(res, 200, { data: data.marketers });
  }

  if (seg[1] === 'manufacturing' && seg[2] === 'batches') {
    if (method === 'GET') return sendJson(res, 200, { data: data.batches });
    if (method === 'POST') {
      if (!requireRole(req, res, ROLE_WRITE_PRODUCTION)) return;
      const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      if (typeof b.product !== 'string' || !b.product.trim()) return validationError(res, { product: ['Product name is required.'] });
      const planned = Math.trunc(Number(b.planned) || 0);
      if (planned < 1) return validationError(res, { planned: ['Planned quantity must be at least 1.'] });
      const batch = { id: 'BK-' + (++batchSeq), product: b.product.trim(), planned, produced: 0, status: 'processing' };
      data.batches.unshift(batch);
      return sendJson(res, 201, { data: batch });
    }
  }

  if (seg[1] === 'logistics' && seg[2] === 'deliveries') {
    if (method === 'GET') return sendJson(res, 200, { data: data.deliveries });
    if (method === 'POST') {
      if (!requireRole(req, res, ROLE_WRITE_LOGISTICS)) return;
      const b = await readBody(req).catch(() => null); if (!b) return sendJson(res, 400, { message: 'Invalid JSON body.' });
      const errors = {};
      if (typeof b.customer !== 'string' || !b.customer.trim()) errors.customer = ['Customer is required.'];
      if (typeof b.route !== 'string' || !b.route.trim()) errors.route = ['Route is required.'];
      if (Object.keys(errors).length) return validationError(res, errors);
      const delivery = {
        id: 'WB-' + (++deliverySeq),
        customer: b.customer.trim(),
        route: b.route.trim(),
        operator: typeof b.operator === 'string' && b.operator.trim() ? b.operator.trim() : 'Unassigned',
        status: 'pending'
      };
      data.deliveries.unshift(delivery);
      return sendJson(res, 201, { data: delivery });
    }
  }

  return sendJson(res, 404, { message: `Endpoint not found: ${method} ${pathName}` });
}

/* Static frontend ---------------------------------------------------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'
};
function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const filePath = path.join(PUBLIC_DIR, rel);
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
  const spaFallback = (req.method === 'GET' || req.method === 'HEAD') && !path.extname(rel)
    && rel !== '/api' && !rel.startsWith('/api/');
  fs.stat(filePath, (err, st) => {
    const target = !err && st.isDirectory()
      ? path.join(filePath, 'index.html')
      : (!err || !spaFallback ? filePath : path.join(PUBLIC_DIR, 'index.html'));
    fs.stat(target, (err2, tst) => {
      if (err2) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      const extension = path.extname(target);
      const isShell = target.endsWith('.html') || path.basename(target) === 'sw.js';
      const mustRevalidate = isShell || ['.js', '.css', '.webmanifest'].includes(extension);
      const headers = {
        'Content-Type': MIME[extension] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Last-Modified': tst.mtime.toUTCString(),
        // Deploys must reach an open dashboard on the next reload. HTML and
        // the worker are never cached; JS/CSS/manifest revalidate via
        // Last-Modified/304. Long-lived caching remains for immutable images.
        'Cache-Control': isShell ? 'no-store' : mustRevalidate ? 'no-cache' : 'public, max-age=3600'
      };
      const ims = req.headers['if-modified-since'];
      if (ims && !Number.isNaN(Date.parse(ims)) && Math.floor(Date.parse(ims) / 1000) >= Math.floor(tst.mtime.getTime() / 1000)) {
        res.writeHead(304, headers);
        return res.end();
      }
      fs.readFile(target, (err3, content) => {
        if (err3) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
        res.writeHead(200, headers);
        res.end(content);
      });
    });
  });
}

/* Optional same-origin Laravel upstream. The browser continues to use
 * relative /api URLs and receives Laravel's session/CSRF cookies unchanged.
 * With no LARAVEL_API_URL, the reference Node API remains the default. */
function proxyLaravelRequest(req, res, url) {
  if (!laravelApiTarget) return false;
  const target = new URL(laravelApiTarget);
  const basePath = target.pathname.endsWith('/') ? target.pathname.slice(0, -1) : target.pathname;
  target.pathname = basePath + url.pathname;
  target.search = url.search;
  const transport = target.protocol === 'https:' ? https : http;
  const headers = { ...req.headers };
  for (const name of ['connection', 'keep-alive', 'proxy-connection', 'upgrade', 'content-length', 'transfer-encoding']) {
    delete headers[name];
  }
  headers['x-forwarded-for'] = [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', ');
  headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http');
  headers['x-forwarded-host'] = req.headers.host || target.host;
  const upstream = transport.request(target, { method: req.method, headers }, upstreamRes => {
    const responseHeaders = { ...upstreamRes.headers };
    for (const name of ['connection', 'keep-alive', 'transfer-encoding', 'upgrade']) delete responseHeaders[name];
    res.writeHead(upstreamRes.statusCode || 502, responseHeaders);
    upstreamRes.pipe(res);
  });
  upstream.on('error', error => {
    console.error('[laravel proxy]', error.message);
    if (!res.headersSent) sendJson(res, 502, { message: 'Laravel API is unavailable. Check LARAVEL_API_URL and the local Laravel server.' });
    else res.end();
  });
  req.pipe(upstream);
  return true;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    // Opt-in app-preview entry point. Normal deployments keep the public
    // homepage at /; this preview opens the live dashboard/login flow.
    if (LIVE_PREVIEW && url.pathname === '/' && !url.searchParams.has('live') && ['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(302, { Location: '/?live=1#/app/dashboard', 'Cache-Control': 'no-store' });
      return res.end();
    }
    if (url.pathname.startsWith('/api/')) {
      if (proxyLaravelRequest(req, res, url)) return;
      await handleApi(req, res, url);
      if (STORE_FILE && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        try { persistStore(); } catch (e) { console.error('[store] persist failed:', e.message); }
      }
      return;
    }
    serveStatic(req, res, url);
  } catch (e) {
    if (!res.headersSent) sendJson(res, 500, { message: 'Internal server error.' });
    console.error(e);
  }
});

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => server.close(() => {
    try { persistStore(); } catch (e) { console.error('[store] final persist failed:', e.message); }
    process.exit(0);
  }));
}

server.listen(PORT, HOST, () => {
  console.log(`MANAB-IBO Phase 2 backend listening on http://${HOST}:${PORT} (API + public/)`);
  console.log(`App (live mode): http://localhost:${PORT}/?live=1#/login`);
  if (STORE_FILE) console.log('[store] persistence ON (' + STORE_FILE + ') \u2014 ' + (restoredStore ? 'restored saved store' : 'fresh seed'));
});
