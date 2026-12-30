/* Retail & Supermarket Branch Manager command centre.
   All production-looking values on these screens come from Laravel API calls.
   There is intentionally no Store.DEMO fallback for this workspace. */
(function (global) {
  'use strict';
  const U = global.UI;
  const root = () => document.getElementById('app-root');
  const esc = U.escapeHtml;
  const state = { branch: null, context: null, active: 'branch_dashboard', modules: {}, dashboard: null, report: null, settings: null };

  const f = (name, label, type, options, required, extra) => Object.assign({ name, label, type: type || 'text', options: options || '', required: !!required }, extra || {});
  const c = (key, label, type) => ({ key, label, type: type || '' });
  const F = {
    title: f('title', 'Title', 'text', '', true), name: f('name', 'Name', 'text', '', true),
    sku: f('sku', 'SKU / barcode', 'text'), category: f('category', 'Category'), brand: f('brand', 'Brand'),
    unit: f('unit', 'Unit', 'text', 'Piece,Kg,Pack,Bottle,Bag,Box', false),
    supplier: f('supplier', 'Supplier', 'text'), cost: f('cost', 'Unit cost (₦)', 'number'), price: f('price', 'Retail price (₦)', 'number', '', true),
    stock: f('stock', 'Opening stock', 'number'), reorder: f('reorder', 'Reorder level', 'number'),
    batch_number: f('batch_number', 'Batch number'), expiry_date: f('expiry_date', 'Expiry date', 'date'),
    product_id: f('product_id', 'Product', 'select', 'products', true), customer_id: f('customer_id', 'Customer', 'select', 'customers', true),
    supplier_id: f('supplier_id', 'Supplier', 'select', 'suppliers'), sale_id: f('sale_id', 'Original sale', 'select', 'sales', true),
    staff_id: f('staff_id', 'Staff member', 'select', 'staff', true), purchase_request_id: f('purchase_request_id', 'Purchase request', 'select', 'purchaseRequests', true),
    quantity: f('quantity', 'Quantity', 'number', '', true), points: f('points', 'Points adjustment', 'number', '', true),
    amount: f('amount', 'Amount (₦)', 'number', '', true), description: f('description', 'Description / reason', 'textarea'),
    notes: f('notes', 'Notes', 'textarea'), status: f('status', 'Status', 'select', ['active', 'inactive']),
    kind: f('kind', 'Record type', 'select', ['category', 'brand', 'warehouse', 'shelf']),
    role: f('role', 'Role', 'select', ['Cashier', 'Stock Clerk', 'Branch Manager', 'Accountant', 'Other']),
    email: f('email', 'Email', 'email'), phone: f('phone', 'Phone'), group: f('group', 'Customer group'),
    debt: f('debt', 'Outstanding debt (₦)', 'number'), purchases: f('purchases', 'Purchases', 'number'),
    contact: f('contact', 'Contact person'), orders: f('orders', 'Orders', 'number'), balance: f('balance', 'Balance (₦)', 'number'),
    discount_percent: f('discount_percent', 'Discount %', 'number', '', false, { min: 0, max: 100, step: '0.1' }),
    max_discount: f('max_discount', 'Maximum discount %', 'number', '', false, { min: 0, max: 100, step: '0.1' }),
    promotion_code: f('promotion_code', 'Promotion code'), price_level: f('price_level', 'Price level'),
    start_date: f('start_date', 'Start date', 'date'), end_date: f('end_date', 'End date', 'date'),
    location_from: f('location_from', 'From location'), location_to: f('location_to', 'To location'),
    expected_qty: f('expected_qty', 'Expected quantity', 'number', '', true), counted_qty: f('counted_qty', 'Counted quantity', 'number', '', true),
    bins: f('bins', 'Bins / capacity', 'number'), clock_in: f('clock_in', 'Clock in', 'datetime-local', '', true),
    clock_out: f('clock_out', 'Clock out', 'datetime-local'), cashier_name: f('cashier_name', 'Cashier name', 'text', '', true),
    opening_float: f('opening_float', 'Opening float (₦)', 'number', '', true),
    method: f('method', 'Payment method', 'select', ['Cash', 'Bank Transfer'], true),
    date: f('date', 'Date', 'date'), occurred_on: f('occurred_on', 'Date', 'date'),
    expected_date: f('expected_date', 'Expected date', 'date'), expense_category: f('expense_category', 'Expense category'),
    vendor: f('vendor', 'Vendor / payee'), severity: f('severity', 'Severity', 'select', ['info', 'warning', 'danger']),
    closing_date: f('closing_date', 'Closing date', 'date', '', true), counted_cash: f('counted_cash', 'Counted cash (₦)', 'number', '', true),
    handover_notes: f('handover_notes', 'Handover notes', 'textarea'),
    variants: f('variants', 'Variants (comma separated)', 'tags'), discount_limit: f('discount_limit', 'Maximum discount %', 'number', '', false, { min: 0, max: 100, step: '0.1' }),
    price_levels: f('price_levels', 'Price levels', 'priceLevels')
  };
  const statusChoices = ['pending', 'approved', 'rejected', 'completed', 'active', 'inactive', 'confirmed', 'open', 'read', 'unread', 'low_stock', 'out_of_stock'];
  const modules = [
    { key: 'branch_dashboard', label: 'Branch Dashboard', icon: 'grid', section: 'Overview', description: 'Branch-scoped sales, stock, cash and operational health.' },
    { key: 'sales_pos', label: 'Sales & POS Management', icon: 'cart', section: 'Sales & catalogue', description: 'Scan, sell, suspend and synchronize branch POS sales.' },
    { key: 'sales_transactions', label: 'Sales Transactions', icon: 'receipt', section: 'Sales & catalogue', description: 'Server-confirmed and pending sales register.', columns: [c('reference', 'Transaction'), c('date', 'Date', 'date'), c('customer', 'Customer'), c('cashier', 'Cashier'), c('payment_method', 'Payment'), c('amount', 'Total', 'money'), c('status', 'Status', 'status')] },
    { key: 'products', label: 'Product Management', icon: 'box', section: 'Sales & catalogue', description: 'Catalogue, variants, pricing levels and discount limits.', writable: true, createLabel: 'Add product', edit: true, fields: [F.name, F.sku, F.category, F.brand, F.unit, F.supplier, F.cost, F.price, F.stock, F.reorder, F.batch_number, F.expiry_date, F.variants, F.price_levels, F.discount_limit], columns: [c('name', 'Product'), c('sku', 'SKU'), c('category', 'Category'), c('brand', 'Brand'), c('price', 'Price', 'money'), c('stock', 'Stock', 'number'), c('status', 'Status', 'status')] },
    { key: 'categories_brands', label: 'Categories & Brands', icon: 'layers', section: 'Sales & catalogue', description: 'Maintain branch catalogue classifications.', writable: true, createLabel: 'Add classification', edit: true, fields: [F.title, F.kind, F.description, F.status], columns: [c('title', 'Name'), c('kind', 'Type'), c('description', 'Description'), c('status', 'Status', 'status')] },
    { key: 'pricing_promotions', label: 'Pricing & Promotions', icon: 'tag', section: 'Sales & catalogue', description: 'Discount rules and promotion approvals.', writable: true, createLabel: 'New promotion', edit: true, fields: [F.title, F.promotion_code, F.price_level, F.discount_percent, F.max_discount, F.start_date, F.end_date, F.description], columns: [c('title', 'Promotion'), c('promotion_code', 'Code'), c('discount_percent', 'Discount %', 'number'), c('max_discount', 'Limit %', 'number'), c('start_date', 'Start', 'date'), c('end_date', 'End', 'date'), c('status', 'Status', 'status')] },
    { key: 'inventory_control', label: 'Inventory & Stock Control', icon: 'layers', section: 'Inventory & procurement', description: 'Branch stock levels and valuation at cost.', columns: [c('name', 'Product'), c('sku', 'SKU'), c('stock', 'On hand', 'number'), c('reorder', 'Reorder', 'number'), c('inventory_value', 'Value', 'money'), c('status', 'Status', 'status')], rowActions: [{ action: 'goto', label: 'Adjust', target: 'stock_adjustment' }] },
    { key: 'stock_receiving', label: 'Stock Receiving', icon: 'download', section: 'Inventory & procurement', description: 'Receive goods and create traceable batches.', writable: true, createLabel: 'Receive stock', fields: [F.product_id, F.quantity, F.batch_number, F.expiry_date, F.supplier_id, F.occurred_on], columns: [c('reference', 'Receipt'), c('product_name', 'Product'), c('quantity', 'Received', 'number'), c('batch_number', 'Batch'), c('supplier_name', 'Supplier'), c('status', 'Status', 'status'), c('date', 'Date', 'date')] },
    { key: 'stock_adjustment', label: 'Stock Adjustment', icon: 'refresh', section: 'Inventory & procurement', description: 'Request approved increases and decreases.', writable: true, createLabel: 'Request adjustment', fields: [F.product_id, F.quantity, F.description], columns: [c('reference', 'Reference'), c('product_name', 'Product'), c('quantity', 'Adjustment', 'number'), c('description', 'Reason'), c('status', 'Status', 'status')] },
    { key: 'stock_transfer', label: 'Stock Transfer', icon: 'route', section: 'Inventory & procurement', description: 'Transfer stock between branch locations.', writable: true, createLabel: 'New transfer', fields: [F.product_id, F.quantity, F.location_from, F.location_to, F.description], columns: [c('reference', 'Transfer'), c('product_name', 'Product'), c('quantity', 'Quantity', 'number'), c('location_from', 'From'), c('location_to', 'To'), c('status', 'Status', 'status')] },
    { key: 'stocktake', label: 'Stocktake & Stock Audit', icon: 'search', section: 'Inventory & procurement', description: 'Count stock and analyse variances before approval.', writable: true, createLabel: 'New stocktake', fields: [F.product_id, F.expected_qty, F.counted_qty, F.description], columns: [c('reference', 'Count'), c('product_name', 'Product'), c('expected_qty', 'Expected', 'number'), c('counted_qty', 'Counted', 'number'), c('variance', 'Variance', 'number'), c('status', 'Status', 'status')] },
    { key: 'warehouse_shelves', label: 'Warehouse & Shelf Management', icon: 'store', section: 'Inventory & procurement', description: 'Branch warehouses, shelves and locations.', writable: true, createLabel: 'Add location', edit: true, fields: [F.title, F.kind, F.location, F.bins, F.status], columns: [c('title', 'Location'), c('kind', 'Type'), c('location', 'Address / shelf'), c('bins', 'Bins', 'number'), c('status', 'Status', 'status')] },
    { key: 'batches_expiry', label: 'Batch & Expiry Management', icon: 'clock', section: 'Inventory & procurement', description: 'Batch quantities, expiry dates and quarantine.', edit: true, fields: [F.status, F.expiry_date], columns: [c('batch_number', 'Batch'), c('product_name', 'Product'), c('quantity', 'Quantity', 'number'), c('expiry_date', 'Expiry', 'date'), c('status', 'Status', 'status')] },
    { key: 'reorder', label: 'Reorder & Stock Replenishment', icon: 'refresh', section: 'Inventory & procurement', description: 'Reorder suggestions based on recorded sales and stock.', columns: [c('name', 'Product'), c('stock', 'On hand', 'number'), c('reorder', 'Reorder', 'number'), c('average_daily_sales', 'Avg/day', 'number'), c('suggested_quantity', 'Suggested', 'number'), c('supplier', 'Supplier')], rowActions: [{ action: 'reorder', label: 'Request' }] },
    { key: 'staff', label: 'Cashier & Staff Management', icon: 'users', section: 'People, payments & customers', description: 'Branch staff, roles and active cashier records.', writable: true, createLabel: 'Add staff', edit: true, fields: [F.name, F.role, F.email, F.phone, F.status], columns: [c('title', 'Name'), c('role', 'Role'), c('email', 'Email'), c('phone', 'Phone'), c('status', 'Status', 'status')] },
    { key: 'shifts', label: 'Attendance & Shift Management', icon: 'clock', section: 'People, payments & customers', description: 'Monitor cashier shifts and attendance.', writable: true, createLabel: 'Record shift', fields: [F.staff_id, F.clock_in, F.clock_out, F.notes], columns: [c('staff_name', 'Cashier'), c('clock_in', 'Clock in', 'date'), c('clock_out', 'Clock out', 'date'), c('status', 'Status', 'status'), c('notes', 'Notes')] },
    { key: 'tills', label: 'Cash & Till Management', icon: 'wallet', section: 'People, payments & customers', description: 'Opening floats, expected cash and drawer reconciliation.', writable: true, createLabel: 'Open till', fields: [F.cashier_name, F.opening_float, F.clock_in], columns: [c('title', 'Cashier'), c('opening_float', 'Float', 'money'), c('expected_cash', 'Expected', 'money'), c('counted_cash', 'Counted', 'money'), c('variance', 'Variance', 'money'), c('status', 'Status', 'status')] },
    { key: 'payments', label: 'Payment Management', icon: 'card', section: 'People, payments & customers', description: 'Cash and bank records; gateway money stays server-verified.', writable: true, createLabel: 'Record pending payment', fields: [F.method, F.amount, F.reference || f('reference', 'Reference'), F.date], columns: [c('reference', 'Reference'), c('provider', 'Provider'), c('method', 'Method'), c('amount', 'Amount', 'money'), c('status', 'Status', 'status'), c('date', 'Date', 'date')] },
    { key: 'payment_reconciliation', label: 'Payment Reconciliation', icon: 'check', section: 'People, payments & customers', description: 'Match confirmed payments to unique branch sales.', columns: [c('reference', 'Payment'), c('provider', 'Provider'), c('amount', 'Amount', 'money'), c('sale_reference', 'Sale'), c('match_status', 'Match'), c('variance', 'Variance', 'money'), c('status', 'Status', 'status')], rowActions: [{ action: 'reconcile', label: 'Reconcile' }] },
    { key: 'customers', label: 'Customer Management', icon: 'users', section: 'People, payments & customers', description: 'Branch customer records and balances.', writable: true, createLabel: 'Add customer', edit: true, fields: [F.name, F.phone, F.group, F.points, F.debt, F.purchases, F.status], columns: [c('name', 'Customer'), c('phone', 'Phone'), c('group', 'Group'), c('points', 'Points', 'number'), c('debt', 'Debt', 'money'), c('purchases', 'Purchases', 'number'), c('status', 'Status', 'status')] },
    { key: 'loyalty', label: 'Customer Loyalty', icon: 'star', section: 'People, payments & customers', description: 'Earn and redeem loyalty points with an audit trail.', writable: true, createLabel: 'Adjust points', fields: [F.customer_id, F.points, F.description], columns: [c('name', 'Customer'), c('group', 'Group'), c('points', 'Balance', 'number'), c('debt', 'Debt', 'money'), c('status', 'Status', 'status')] },
    { key: 'purchase_requests', label: 'Procurement & Purchase Requests', icon: 'truck', section: 'Procurement, finance & control', description: 'Supplier requests and approval workflow.', writable: true, createLabel: 'New purchase request', edit: true, fields: [F.supplier_id, F.product_id, F.quantity, F.amount, F.expected_date, F.notes], columns: [c('reference', 'Request'), c('supplier_name', 'Supplier'), c('product_name', 'Product'), c('quantity', 'Qty', 'number'), c('amount', 'Amount', 'money'), c('expected_date', 'Expected', 'date'), c('status', 'Status', 'status')] },
    { key: 'suppliers', label: 'Supplier Management', icon: 'truck', section: 'Procurement, finance & control', description: 'Branch supplier contacts and balances.', writable: true, createLabel: 'Add supplier', edit: true, fields: [F.name, F.contact, F.phone, F.category, F.orders, F.balance, F.status], columns: [c('name', 'Supplier'), c('contact', 'Contact'), c('phone', 'Phone'), c('category', 'Category'), c('orders', 'Orders', 'number'), c('balance', 'Balance', 'money'), c('status', 'Status', 'status')] },
    { key: 'goods_received', label: 'Goods Received', icon: 'package', section: 'Procurement, finance & control', description: 'Receive approved supplier deliveries and monitor batches.', writable: true, createLabel: 'Record delivery', fields: [F.purchase_request_id, F.product_id, F.quantity, F.batch_number, F.expiry_date, F.supplier_id], columns: [c('reference', 'GRN'), c('supplier_name', 'Supplier'), c('product_name', 'Product'), c('quantity', 'Received', 'number'), c('batch_number', 'Batch'), c('status', 'Status', 'status')] },
    { key: 'returns_refunds', label: 'Returns & Refunds', icon: 'refresh', section: 'Procurement, finance & control', description: 'Return requests, stock restoration and refund approval.', writable: true, createLabel: 'New return', fields: [F.sale_id, F.product_id, F.quantity, F.refund_reason || f('refund_reason', 'Refund reason', 'textarea')], columns: [c('reference', 'Return'), c('sale_id', 'Sale'), c('product_name', 'Product'), c('quantity', 'Qty', 'number'), c('amount', 'Refund', 'money'), c('status', 'Status', 'status')] },
    { key: 'expenses', label: 'Expenses & Petty Cash', icon: 'wallet', section: 'Procurement, finance & control', description: 'Branch expenses with approval tracking.', writable: true, createLabel: 'New expense', edit: true, fields: [F.title, F.amount, F.expense_category, F.vendor, F.occurred_on, F.description], columns: [c('title', 'Expense'), c('expense_category', 'Category'), c('vendor', 'Vendor'), c('amount', 'Amount', 'money'), c('status', 'Status', 'status'), c('date', 'Date', 'date')] },
    { key: 'approvals', label: 'Branch Approvals Centre', icon: 'check', section: 'Procurement, finance & control', description: 'Review refunds, expenses, promotions and stock requests.', columns: [c('reference', 'Reference'), c('module', 'Module'), c('title', 'Request'), c('amount', 'Amount', 'money'), c('status', 'Status', 'status'), c('date', 'Requested', 'date')], rowActions: [{ action: 'approve', label: 'Approve' }, { action: 'reject', label: 'Reject' }] },
    { key: 'loss_prevention', label: 'Loss Prevention & Audit', icon: 'shield', section: 'Procurement, finance & control', description: 'Audit notes and unusual-activity alerts.', writable: true, createLabel: 'Add audit note', fields: [F.title, F.severity, F.description], columns: [c('title', 'Alert / note'), c('type', 'Type'), c('severity', 'Severity'), c('message', 'Details'), c('status', 'Status', 'status'), c('date', 'Date', 'date')] },
    { key: 'sales_reports', label: 'Sales & Profitability Reports', icon: 'chart', section: 'Reports & administration', description: 'Recorded sales, costs and gross profit.', report: 'sales' },
    { key: 'inventory_reports', label: 'Inventory Reports', icon: 'chart', section: 'Reports & administration', description: 'Stock, valuation and reorder report.', report: 'inventory' },
    { key: 'cashier_reports', label: 'Cashier Performance Reports', icon: 'chart', section: 'Reports & administration', description: 'Recorded shifts, transactions and sales by cashier.', report: 'cashiers' },
    { key: 'customer_reports', label: 'Customer Reports', icon: 'chart', section: 'Reports & administration', description: 'Customer spending, loyalty and balances.', report: 'customers' },
    { key: 'supplier_reports', label: 'Supplier Reports', icon: 'chart', section: 'Reports & administration', description: 'Supplier balances and delivery monitoring.', report: 'suppliers' },
    { key: 'notifications', label: 'Notifications & Alerts', icon: 'bell', section: 'Reports & administration', description: 'Branch stock, payment, approval and fraud alerts.', columns: [c('title', 'Alert'), c('severity', 'Severity'), c('message', 'Message'), c('status', 'Status', 'status'), c('date', 'Date', 'date')], rowActions: [{ action: 'read', label: 'Mark read' }] },
    { key: 'daily_closing', label: 'Daily Closing & Handover', icon: 'clipboard', section: 'Reports & administration', description: 'Close the day with cash variance and handover notes.', writable: true, createLabel: 'Close day', fields: [F.title, F.closing_date, F.counted_cash, F.handover_notes], columns: [c('title', 'Closing'), c('closing_date', 'Date', 'date'), c('expected_cash', 'Expected cash', 'money'), c('sales_total', 'Sales', 'money'), c('expenses_total', 'Expenses', 'money'), c('counted_cash', 'Counted', 'money'), c('variance', 'Variance', 'money'), c('status', 'Status', 'status')] },
    { key: 'settings', label: 'Branch Settings', icon: 'settings', section: 'Reports & administration', description: 'Branch targets, preferences and authorized access.' }
  ];
  const byKey = Object.fromEntries(modules.map(m => [m.key, m]));
  const reportColumns = {
    sales: [c('reference', 'Reference'), c('date', 'Date', 'date'), c('customer', 'Customer'), c('cashier', 'Cashier'), c('payment_method', 'Payment'), c('total', 'Total', 'money'), c('cost', 'Cost', 'money'), c('gross_profit', 'Gross profit', 'money'), c('status', 'Status', 'status')],
    inventory: [c('sku', 'SKU'), c('name', 'Product'), c('category', 'Category'), c('stock', 'Stock', 'number'), c('reorder', 'Reorder', 'number'), c('value', 'Value', 'money'), c('batch', 'Batch'), c('expiry', 'Expiry', 'date'), c('status', 'Status', 'status')],
    cashiers: [c('name', 'Cashier'), c('role', 'Role'), c('shifts', 'Shifts', 'number'), c('transactions', 'Transactions', 'number'), c('sales', 'Sales', 'money'), c('average', 'Average', 'money'), c('status', 'Status', 'status')],
    customers: [c('name', 'Customer'), c('phone', 'Phone'), c('group', 'Group'), c('points', 'Points', 'number'), c('period_spent', 'Period spent', 'money'), c('debt', 'Debt', 'money'), c('status', 'Status', 'status')],
    suppliers: [c('name', 'Supplier'), c('contact', 'Contact'), c('category', 'Category'), c('orders', 'Orders', 'number'), c('received_count', 'Received', 'number'), c('balance', 'Balance', 'money'), c('status', 'Status', 'status')]
  };

  function isRetailManager() { const s = Store.state.session; return !!s && s.role === 'branch_manager' && s.industry === 'supermarket'; }
  function isRetailRoute() { const hash = location.hash || ''; return hash.includes('/app/retail'); }
  function useRetailShell() {
    const s = Store.state.session;
    if (!s || s.industry !== 'supermarket') return false;
    const retailRoute = isRetailRoute();
    return (s.role === 'branch_manager' && (!!MIBOS_CONFIG.liveMode || retailRoute))
      || (['owner', 'director'].includes(s.role) && retailRoute);
  }
  function canAccess() { const s = Store.state.session; return !!s && s.industry === 'supermarket' && ['branch_manager', 'owner', 'director'].includes(s.role); }
  function currentBranch() { const s = Store.state.session; if (!s) return ''; return state.branch || s.branch || ''; }
  function branchParams(extra) { return Object.assign({ branch: currentBranch() }, extra || {}); }
  function nav() {
    const sections = [];
    modules.forEach(m => {
      let section = sections.find(s => s.section === m.section);
      if (!section) { section = { section: m.section, items: [] }; sections.push(section); }
      section.items.push({ key: m.key, label: m.label, icon: m.icon, href: m.key === 'branch_dashboard' ? '#/app/dashboard' : '#/app/retail/' + m.key });
    });
    return sections;
  }
  function moduleFor(key) { return byKey[key] || byKey.branch_dashboard; }
  function money(value) { return value === null || value === undefined || value === '' ? 'Not recorded' : U.money(value); }
  function number(value) { return value === null || value === undefined || value === '' ? '—' : U.num(value); }
  function valueAt(row, key) {
    if (key.includes('.')) return key.split('.').reduce((obj, part) => obj && obj[part], row);
    if (row[key] !== undefined && row[key] !== null) return row[key];
    const details = row.details || {};
    if (details[key] !== undefined) return details[key];
    if (key === 'variance') {
      if (details.variance !== undefined) return details.variance;
      if (details.counted_qty !== undefined && details.expected_qty !== undefined) return Number(details.counted_qty) - Number(details.expected_qty);
    }
    return '';
  }
  function cell(row, column) {
    const value = valueAt(row, column.key);
    if (column.type === 'money') return money(value);
    if (column.type === 'number') return number(value);
    if (column.type === 'date') return value ? U.date(value) : '—';
    if (column.type === 'status') return value ? U.badge(String(value).replaceAll('_', ' ')) : '—';
    if (column.key === 'message' || column.key === 'description' || column.key === 'notes') return esc(value || '—');
    return esc(value === null || value === undefined || value === '' ? '—' : value);
  }
  function pageHead(module, actions) {
    const branches = (state.context && state.context.authorized_branches) || [Store.state.session.branch];
    const selector = `<label class="branch-selector"><span>Branch</span><select class="select" data-branch-select ${branches.length < 2 ? 'disabled' : ''} aria-label="Authorized branch">${branches.map(b => `<option value="${esc(b)}" ${b === currentBranch() ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
    return `<div class="page-head retail-page-head"><div><div class="eyebrow">RETAIL & SUPERMARKET · BRANCH OPERATIONS</div><h1>${esc(module.label)}</h1><p>${esc(module.description || '')}</p></div><div class="page-actions">${selector}${actions || ''}</div></div><div class="scope-note">${U.icon('shield')} Showing only <strong>${esc(currentBranch())}</strong> · ${esc(Store.state.session.business)}</div>`;
  }
  function bindCommon(key) {
    const select = root().querySelector('[data-branch-select]');
    if (select) select.addEventListener('change', () => { state.branch = select.value; render(state.active); });
    const create = root().querySelector('[data-create-module]');
    if (create) create.addEventListener('click', () => openForm(key));
    const exp = root().querySelector('[data-export-module]');
    if (exp) exp.addEventListener('click', () => exportModule(key, exp));
  }
  function loadingBody(label) { return `<div class="card loading-card" aria-busy="true"><div class="loading-line"></div><div class="loading-line short"></div><p>Loading ${esc(label || 'branch records')} from Laravel…</p></div>`; }
  function errorBody(error, retry) { return `<div class="card error-card"><div class="empty-state">${U.icon('alert')}<h3>Could not load this register</h3><p>${esc((error && error.message) || 'The Laravel API request failed.')}</p><button type="button" class="btn btn-outline" data-retry>${U.icon('refresh')} Retry</button></div></div>`; }
  function bindRetry(key) { const b = root().querySelector('[data-retry]'); if (b) b.addEventListener('click', () => key === 'notifications' ? loadNotifications() : loadModule(key)); }

  async function ensureContext() {
    if (state.context) return state.context;
    const res = await API.retailContext({ branch: currentBranch() });
    state.context = res.data;
    if (!state.branch) state.branch = res.data.branch;
    return state.context;
  }
  async function render(key) {
    if (!byKey[key]) {
      U.toast('Unknown retail module route.', 'error');
      Router.go('/app/retail/branch_dashboard');
      return;
    }
    state.active = key;
    if (!canAccess()) { U.toast('This command centre is available to Retail & Supermarket managers and authorized head-office users.', 'error'); Router.go('/app/dashboard'); return; }
    try {
      await ensureContext();
      if (state.active !== key) return;
    } catch (e) {
      if (state.active !== key) return;
      root().querySelector('#page-content').innerHTML = pageHead(moduleFor(key), '') + errorBody(e, true);
      bindRetry(key);
      return;
    }
    if (key === 'branch_dashboard') return dashboard();
    if (key === 'sales_pos') return global.RetailPos ? global.RetailPos.render() : Promise.reject(new Error('POS module did not load.'));
    if (key === 'settings') return settingsPage();
    if (byKey[key] && byKey[key].report) return reportPage(key);
    return modulePage(key);
  }

  function modulePage(key) {
    const m = moduleFor(key);
    const actions = `${m.writable ? `<button type="button" class="btn btn-primary" data-create-module>${U.icon('plus')} ${esc(m.createLabel || 'New record')}</button>` : ''}<button type="button" class="btn btn-outline" data-export-module>${U.icon('download')} Export</button>`;
    root().querySelector('#page-content').innerHTML = pageHead(m, actions) + `<div id="module-body">${loadingBody(m.label)}</div>`;
    bindCommon(key); bindRetry(key);
    return key === 'notifications' ? loadNotifications() : loadModule(key);
  }
  function filtersFor(key) {
    if (!state.modules[key] || !state.modules[key].filters) state.modules[key] = Object.assign(state.modules[key] || {}, { filters: { q: '', status: '', from: '', to: '', category: '', page: 1, per_page: 10 } });
    return state.modules[key].filters;
  }
  async function loadModule(key, changes) {
    const filters = Object.assign(filtersFor(key), changes || {});
    state.modules[key].filters = filters;
    const body = root().querySelector('#module-body');
    if (body) { body.innerHTML = loadingBody(moduleFor(key).label); body.setAttribute('aria-busy', 'true'); }
    try {
      const res = await API.retailList(key, branchParams(filters));
      if (state.active !== key) return;
      state.modules[key] = Object.assign(state.modules[key] || {}, { rows: res.data || [], meta: res.meta || {}, options: res.options || {}, filters });
      renderModuleBody(key);
    } catch (e) { if (state.active === key && body) body.innerHTML = errorBody(e, true); if (state.active === key) bindRetry(key); }
  }
  async function loadNotifications(changes) {
    const filters = Object.assign(filtersFor('notifications'), changes || {});
    state.modules.notifications = Object.assign(state.modules.notifications || {}, { filters });
    const body = root().querySelector('#module-body');
    if (body) body.innerHTML = loadingBody('notifications');
    try {
      const res = await API.retailNotifications(branchParams(filters));
      if (state.active !== 'notifications') return;
      state.modules.notifications = Object.assign(state.modules.notifications || {}, { rows: res.data || [], meta: res.meta || {}, options: {}, filters, unread: res.unread || 0 });
      renderModuleBody('notifications');
      if (global.RetailPages && global.RetailPages.loadTopbar) global.RetailPages.loadTopbar();
    } catch (e) { if (state.active === 'notifications' && body) body.innerHTML = errorBody(e, true); if (state.active === 'notifications') bindRetry('notifications'); }
  }
  function filterHtml(key) {
    const m = moduleFor(key), v = filtersFor(key);
    return `<form class="card filter-card" data-module-filters><div class="filter-grid"><label>Search<input class="input" type="search" name="q" value="${esc(v.q)}" placeholder="Search ${esc(m.label.toLowerCase())}…"></label><label>Status<select class="select" name="status"><option value="">All statuses</option>${statusChoices.map(s => `<option value="${s}" ${v.status === s ? 'selected' : ''}>${esc(s.replaceAll('_', ' '))}</option>`).join('')}</select></label><label>From<input class="input" type="date" name="from" value="${esc(v.from)}"></label><label>To<input class="input" type="date" name="to" value="${esc(v.to)}"></label>${['products', 'inventory_control', 'suppliers'].includes(key) ? `<label>Category<input class="input" name="category" value="${esc(v.category)}" placeholder="Category"></label>` : ''}</div><div class="filter-actions"><button class="btn btn-primary btn-sm" type="submit">${U.icon('search')} Apply filters</button><button class="btn btn-ghost btn-sm" type="button" data-reset-filters>Reset</button></div></form>`;
  }
  function renderModuleBody(key) {
    const body = root().querySelector('#module-body'); if (!body) return;
    const m = moduleFor(key), data = state.modules[key] || {}, rows = data.rows || [], meta = data.meta || {};
    const columns = m.columns || [];
    const table = rows.length ? `<div class="table-wrap"><table class="table retail-table"><thead><tr>${columns.map(col => `<th>${esc(col.label)}</th>`).join('')}<th class="text-right">Actions</th></tr></thead><tbody>${rows.map(row => `<tr>${columns.map(col => `<td data-label="${esc(col.label)}">${cell(row, col)}</td>`).join('')}<td class="text-right row-actions">${rowActions(key, row)}</td></tr>`).join('')}</tbody></table></div>` : U.emptyState('No records found', 'No branch records match these filters. Try resetting them or create a new record.');
    const pages = Math.max(1, meta.last_page || 1), page = meta.page || 1;
    body.innerHTML = `${filterHtml(key)}<div class="table-card">${table}<div class="pagination"><span>${meta.total || 0} record(s) · Page ${page} of ${pages}</span><div class="pagination-btns"><button type="button" class="btn btn-sm btn-outline" data-page="prev" ${page <= 1 ? 'disabled' : ''}>Prev</button><button type="button" class="btn btn-sm btn-outline" data-page="next" ${page >= pages ? 'disabled' : ''}>Next</button></div></div></div>`;
    body.setAttribute('aria-busy', 'false');
    bindModuleBody(key);
  }
  function rowActions(key, row) {
    const m = moduleFor(key), actions = [`<button type="button" class="btn btn-sm btn-ghost" data-view="${esc(row.id)}" aria-label="View ${esc(row.title || row.name || row.id)}">${U.icon('eye')} View</button>`];
    if (m.edit && !['payments', 'sales_transactions'].includes(key)) actions.push(`<button type="button" class="btn btn-sm btn-ghost" data-edit="${esc(row.id)}">${U.icon('edit')} Edit</button>`);
    (m.rowActions || []).forEach(action => {
      if (action.action === 'approve' && !(row.requires_approval && row.status === 'pending')) return;
      if (action.action === 'reject' && !(row.requires_approval && row.status === 'pending')) return;
      if (action.action === 'read' && row.status !== 'unread') return;
      if (action.action === 'reconcile' && (row.status !== 'confirmed' || row.reconciled_at)) return;
      actions.push(`<button type="button" class="btn btn-sm btn-outline" data-${action.action}="${esc(row.id)}">${esc(action.label)}</button>`);
    });
    if (key !== 'approvals' && row.requires_approval && row.status === 'pending') {
      actions.push(`<button type="button" class="btn btn-sm btn-outline" data-approve="${esc(row.id)}">Approve</button><button type="button" class="btn btn-sm btn-danger" data-reject="${esc(row.id)}">Reject</button>`);
    }
    if (key === 'tills' && row.status === 'active') actions.push(`<button type="button" class="btn btn-sm btn-primary" data-close-till="${esc(row.id)}">Close till</button>`);
    if (key === 'inventory_control') actions.push(`<a class="btn btn-sm btn-outline" href="#/app/retail/stock_adjustment">Adjust</a>`);
    return actions.join(' ');
  }
  function bindModuleBody(key) {
    const body = root().querySelector('#module-body'); if (!body) return;
    const form = body.querySelector('[data-module-filters]');
    if (form) form.addEventListener('submit', e => { e.preventDefault(); const data = new FormData(form); loadModule(key, { q: data.get('q') || '', status: data.get('status') || '', from: data.get('from') || '', to: data.get('to') || '', category: data.get('category') || '', page: 1 }); });
    const reset = body.querySelector('[data-reset-filters]');
    if (reset) reset.addEventListener('click', () => loadModule(key, { q: '', status: '', from: '', to: '', category: '', page: 1 }));
    body.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => loadModule(key, { page: (filtersFor(key).page || 1) + (b.dataset.page === 'next' ? 1 : -1) })));
    const rows = (state.modules[key] || {}).rows || [];
    const find = id => rows.find(r => String(r.id) === String(id));
    body.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => viewRecord(key, find(b.dataset.view))));
    body.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openForm(key, find(b.dataset.edit))));
    body.querySelectorAll('[data-approve]').forEach(b => b.addEventListener('click', () => review(key, find(b.dataset.approve), true)));
    body.querySelectorAll('[data-reject]').forEach(b => b.addEventListener('click', () => review(key, find(b.dataset.reject), false)));
    body.querySelectorAll('[data-reorder]').forEach(b => b.addEventListener('click', () => {
      const row = find(b.dataset.reorder);
      const supplier = ((state.modules[key].options.suppliers || []).find(s => s.name === row.supplier) || {}).id || '';
      openForm('purchase_requests', null, { title: 'Replenishment: ' + row.name, product_id: row.id, quantity: row.suggested_quantity, supplier_id: supplier });
    }));
    body.querySelectorAll('[data-reconcile]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await API.retailAction('payment_reconciliation', b.dataset.reconcile, 'reconcile', {}, branchParams()); U.toast('Payment reconciled against the branch sale.', 'success'); await loadModule(key); }
      catch (e) { U.toast(e.message, 'error'); b.disabled = false; }
    }));
    body.querySelectorAll('[data-close-till]').forEach(b => b.addEventListener('click', () => closeTill(find(b.dataset.closeTill))));
    body.querySelectorAll('[data-read]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await API.readRetailNotifications(b.dataset.read, branchParams()); U.toast('Notification marked as read.', 'success'); await loadNotifications(); if (global.RetailPages.loadTopbar) global.RetailPages.loadTopbar(); }
      catch (e) { U.toast(e.message, 'error'); b.disabled = false; }
    }));
  }

  function viewRecord(key, row) {
    if (!row) return U.toast('Record is not on this page. Reload and try again.', 'warning');
    const details = row.details || {};
    const rows = Object.entries(details).filter(([, v]) => v !== null && v !== '' && typeof v !== 'object').map(([k, v]) => `<div><dt>${esc(k.replaceAll('_', ' '))}</dt><dd>${esc(v)}</dd></div>`).join('');
    const lists = Object.entries(details).filter(([, v]) => Array.isArray(v) && v.length).map(([k, v]) => `<div><dt>${esc(k.replaceAll('_', ' '))}</dt><dd><pre>${esc(JSON.stringify(v, null, 2))}</pre></dd></div>`).join('');
    U.modal({ title: row.title || row.name || row.reference || 'Record details', size: 'lg', body: `<div class="record-summary">${(moduleFor(key).columns || []).slice(0, 5).map(col => `<div><span>${esc(col.label)}</span><strong>${cell(row, col)}</strong></div>`).join('')}</div>${rows || lists ? `<dl class="record-details">${rows}${lists}</dl>` : ''}<p class="muted">Branch: ${esc(row.branch || currentBranch())} · Reference: ${esc(row.reference || row.id)}</p>`, footer: '<button type="button" class="btn btn-outline" data-close>Close</button>' });
  }

  function optionsFor(field, options) {
    const list = Array.isArray(field.options) ? field.options : (options[field.options] || field.choices || []);
    return list.map(item => {
      const value = typeof item === 'object' ? item.id : item, label = typeof item === 'object' ? (item.name || item.title || item.id) : item;
      return `<option value="${esc(value)}">${esc(label)}</option>`;
    }).join('');
  }
  function fieldValue(row, field, prefill) {
    if (prefill && prefill[field.name] !== undefined) return prefill[field.name];
    if (!row) return field.defaultValue || '';
    let value = row[field.name];
    if ((value === undefined || value === null) && row.details) value = row.details[field.name];
    if ((value === undefined || value === null) && (field.name === 'name' || field.name === 'title')) value = row.title || row.name || '';
    if (field.type === 'tags' && Array.isArray(value)) value = value.join(', ');
    return value === null || value === undefined ? '' : value;
  }
  function formFieldHtml(field, row, options, prefill) {
    const value = fieldValue(row, field, prefill), id = 'retail-field-' + field.name;
    let input;
    if (field.type === 'select') input = `<select class="select" id="${id}" data-field="${field.name}" ${field.required ? 'required' : ''}><option value="">Select…</option>${optionsFor(field, options)}</select>`;
    else if (field.type === 'textarea') input = `<textarea class="input" id="${id}" data-field="${field.name}" rows="3" ${field.required ? 'required' : ''}>${esc(value)}</textarea>`;
    else if (field.type === 'tags') input = `<input class="input" id="${id}" data-field="${field.name}" data-type="tags" value="${esc(value)}" placeholder="Small, Large, Red">`;
    else if (field.type === 'priceLevels') input = `<div class="price-level-editor" data-field="${field.name}" data-type="priceLevels"><div data-price-levels></div><button type="button" class="btn btn-sm btn-outline" data-add-price-level>${U.icon('plus')} Add price level</button></div>`;
    else input = `<input class="input" id="${id}" data-field="${field.name}" type="${field.type}" value="${esc(value)}" ${field.required ? 'required' : ''} ${field.min !== undefined ? `min="${field.min}"` : ''} ${field.max !== undefined ? `max="${field.max}"` : ''} ${field.step !== undefined ? `step="${field.step}"` : ''}>`;
    return `<label class="field" for="${id}"><span>${esc(field.label)}${field.required ? ' *' : ''}</span>${input}</label>`;
  }
  function setSelectValues(form, row, prefill) {
    form.querySelectorAll('select[data-field]').forEach(select => {
      const fieldName = select.dataset.field, value = fieldValue(row, { name: fieldName }, prefill);
      if (value !== '') select.value = value;
    });
  }
  function priceLevelRows(container, levels) {
    container.innerHTML = (levels || []).map(level => `<div class="price-level-row"><input class="input" data-level-label placeholder="Label (e.g. Trade)" value="${esc(level.label || '')}" aria-label="Price level label"><input class="input" data-level-price type="number" min="0" step="0.01" placeholder="Price" value="${esc(level.price || '')}" aria-label="Price level amount"><button type="button" class="icon-btn" data-remove-price-level aria-label="Remove price level">${U.icon('x')}</button></div>`).join('');
    container.querySelectorAll('[data-remove-price-level]').forEach(b => b.addEventListener('click', () => { b.closest('.price-level-row').remove(); }));
  }
  async function ensureOptions(key) {
    if (state.modules[key] && state.modules[key].options) return state.modules[key].options;
    const res = await API.retailList(key, branchParams({ per_page: 1 }));
    state.modules[key] = Object.assign(state.modules[key] || {}, { options: res.options || {} });
    return state.modules[key].options;
  }
  async function openForm(key, row, prefill) {
    const m = moduleFor(key); if (!m.fields) return U.toast('This register does not have an edit form.', 'warning');
    try {
      const options = await ensureOptions(key);
      const editing = !!row, fields = m.fields;
      const body = `<form id="retail-record-form" novalidate><div class="form-grid">${fields.map(field => formFieldHtml(field, row, options, prefill)).join('')}</div><div class="form-error alert alert-danger" hidden></div></form>`;
      U.modal({ title: (editing ? 'Edit ' : (m.createLabel || 'New ')) + ' · ' + m.label, size: 'lg', body, footer: `<button type="button" class="btn btn-outline" data-close>Cancel</button><button type="submit" form="retail-record-form" class="btn btn-primary" data-save-record>${editing ? 'Save changes' : esc(m.createLabel || 'Create record')}</button>`, onOpen(el, close) {
        const form = el.querySelector('#retail-record-form');
        setSelectValues(form, row, prefill);
        const levels = el.querySelector('[data-price-levels]');
        if (levels) {
          const initial = fieldValue(row, F.price_levels, prefill);
          priceLevelRows(levels, Array.isArray(initial) ? initial : (row && row.price_levels) || []);
          el.querySelector('[data-add-price-level]').addEventListener('click', () => { priceLevelRows(levels, [...(levels.querySelectorAll('.price-level-row').length ? Array.from(levels.querySelectorAll('.price-level-row')).map(r => ({ label: r.querySelector('[data-level-label]').value, price: r.querySelector('[data-level-price]').value })) : []), { label: '', price: '' }]); });
        }
        form.addEventListener('submit', async e => {
          e.preventDefault();
          const error = form.querySelector('.form-error'), save = el.querySelector('[data-save-record]');
          error.hidden = true;
          const payload = serializeForm(form);
          const missing = fields.filter(field => field.required && (payload[field.name] === '' || payload[field.name] === null || payload[field.name] === undefined));
          if (missing.length) { error.textContent = 'Complete required fields: ' + missing.map(x => x.label).join(', ') + '.'; error.hidden = false; return; }
          save.disabled = true; save.textContent = 'Saving…';
          try {
            if (editing) await API.retailUpdate(key, row.id, payload, branchParams()); else await API.retailCreate(key, payload, branchParams());
            close(); U.toast(editing ? 'Record updated by Laravel.' : 'Record created by Laravel.', 'success');
            if (key === 'notifications') await loadNotifications();
            else if (state.active === key) await loadModule(key);
            else await loadModule(state.active);
            if (global.RetailPages.loadTopbar) global.RetailPages.loadTopbar();
          } catch (err) { error.textContent = err.message + (err.errors ? ' ' + Object.values(err.errors).flat().join(' ') : ''); error.hidden = false; save.disabled = false; save.textContent = editing ? 'Save changes' : (m.createLabel || 'Create record'); }
        });
      } });
    } catch (e) { U.toast(e.message, 'error'); }
  }
  function serializeForm(form) {
    const payload = {};
    form.querySelectorAll('[data-field]').forEach(el => {
      const key = el.dataset.field, type = el.dataset.type || el.type;
      if (type === 'priceLevels') {
        payload[key] = Array.from(el.querySelectorAll('.price-level-row')).map(row => ({ label: row.querySelector('[data-level-label]').value.trim(), price: Number(row.querySelector('[data-level-price]').value || 0) })).filter(x => x.label);
      } else if (type === 'tags') payload[key] = el.value.split(',').map(x => x.trim()).filter(Boolean);
      else if (type === 'number') payload[key] = el.value === '' ? null : Number(el.value);
      else payload[key] = el.value;
    });
    return payload;
  }
  async function review(key, row, approve) {
    if (!row) return;
    const run = async reason => {
      try { await API.retailAction(key === 'approvals' ? 'approvals' : key, row.id, approve ? 'approve' : 'reject', { rejection_reason: reason || '' }, branchParams()); U.toast('Request ' + (approve ? 'approved' : 'rejected') + '.', 'success'); await loadModule(key); if (global.RetailPages.loadTopbar) global.RetailPages.loadTopbar(); }
      catch (e) { U.toast(e.message, 'error'); }
    };
    if (approve) U.confirmDialog('Approve request?', row.reference + ' · ' + row.title, () => run(), 'Approve');
    else U.modal({ title: 'Reject request', body: `<p>${esc(row.reference)} · ${esc(row.title)}</p><label class="field"><span>Reason</span><textarea class="input" data-rejection rows="3"></textarea></label>`, footer: '<button type="button" class="btn btn-outline" data-close>Cancel</button><button type="button" class="btn btn-danger" data-confirm-reject>Reject request</button>', onOpen(el, close) { el.querySelector('[data-confirm-reject]').addEventListener('click', () => { const reason = el.querySelector('[data-rejection]').value; close(); run(reason); }); } });
  }
  function closeTill(row) {
    if (!row) return;
    U.modal({ title: 'Close till · ' + row.title, body: `<p>Expected cash is calculated from the opening float and confirmed cash payments.</p><label class="field"><span>Counted cash (₦) *</span><input class="input" type="number" min="0" step="0.01" data-counted-cash required></label>`, footer: '<button type="button" class="btn btn-outline" data-close>Cancel</button><button type="button" class="btn btn-primary" data-confirm-close>Close & reconcile</button>', onOpen(el, close) { el.querySelector('[data-confirm-close]').addEventListener('click', async () => { const input = el.querySelector('[data-counted-cash]'); if (input.value === '') return U.toast('Enter the counted cash.', 'error'); const b = el.querySelector('[data-confirm-close]'); b.disabled = true; try { await API.retailAction('tills', row.id, 'close', { counted_cash: Number(input.value) }, branchParams()); close(); U.toast('Till closed and variance recorded.', 'success'); await loadModule('tills'); } catch (e) { U.toast(e.message, 'error'); b.disabled = false; } }); } });
  }
  function csvValue(row, column) { const value = valueAt(row, column.key); if (value && typeof value === 'object') return JSON.stringify(value); return value === null || value === undefined ? '' : value; }
  function downloadCsv(filename, columns, rows) {
    const quote = value => '"' + String(value == null ? '' : value).replaceAll('"', '""') + '"';
    const csv = [columns.map(c => quote(c.label)).join(','), ...rows.map(row => columns.map(c => quote(csvValue(row, c))).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function exportModule(key, button) {
    button.disabled = true;
    try {
      const filters = filtersFor(key); let res;
      if (key === 'notifications') res = await API.retailNotifications(branchParams(Object.assign({}, filters, { per_page: 100 })));
      else res = await API.retailList(key, branchParams(Object.assign({}, filters, { export: 1, per_page: 100 })));
      downloadCsv(key + '-export.csv', moduleFor(key).columns || [c('id', 'ID'), c('title', 'Title')], res.data || []);
      U.toast('CSV exported from the current Laravel result set.', 'success');
    } catch (e) { U.toast(e.message, 'error'); } finally { button.disabled = false; }
  }

  function kpi(label, value, icon, tone, foot) { return `<div class="card kpi-card retail-kpi"><div class="kpi-top"><span class="kpi-label">${esc(label)}</span><span class="kpi-icon ${tone || ''}">${U.icon(icon)}</span></div><div class="kpi-value">${value}</div><div class="kpi-foot">${foot || ''}</div></div>`; }
  function simpleTable(title, headers, rows, empty) {
    return `<div class="card"><div class="card-header"><h2>${esc(title)}</h2></div>${rows.length ? `<div class="table-wrap"><table class="table"><thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((v, i) => `<td${i === r.length - 1 && typeof v === 'string' && v.startsWith('<') ? '' : ''}>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<div class="empty-state compact"><p>${esc(empty || 'No records recorded for this branch and period.')}</p></div>`}</div>`;
  }
  async function dashboard() {
    const m = moduleFor('branch_dashboard');
    const filters = state.dashboardFilters || { from: new Date().toISOString().slice(0, 10), to: new Date().toISOString().slice(0, 10) };
    state.dashboardFilters = filters;
    const actions = `<button type="button" class="btn btn-outline" data-dashboard-export>${U.icon('download')} Export activity</button>`;
    root().querySelector('#page-content').innerHTML = pageHead(m, actions) + `<form class="card dashboard-date-filter" data-dashboard-filters><label>From <input class="input" type="date" name="from" value="${esc(filters.from)}"></label><label>To <input class="input" type="date" name="to" value="${esc(filters.to)}"></label><button class="btn btn-primary btn-sm" type="submit">Apply date range</button></form><div id="dashboard-body">${loadingBody('branch dashboard')}</div>`;
    bindCommon('branch_dashboard');
    root().querySelector('[data-dashboard-export]').addEventListener('click', exportDashboard);
    root().querySelector('[data-dashboard-filters]').addEventListener('submit', e => { e.preventDefault(); const data = new FormData(e.target); state.dashboardFilters = { from: data.get('from'), to: data.get('to') }; dashboard(); });
    try {
      const res = await API.retailDashboard(branchParams(filters));
      if (state.active !== 'branch_dashboard') return;
      state.dashboard = res.data; renderDashboard();
    } catch (e) {
      if (state.active !== 'branch_dashboard') return;
      const host = root().querySelector('#dashboard-body');
      if (host) host.innerHTML = errorBody(e, true);
      const b = host && host.querySelector('[data-retry]'); if (b) b.addEventListener('click', dashboard);
    }
  }
  function renderDashboard() {
    const d = state.dashboard, k = d.kpis, body = root().querySelector('#dashboard-body'); if (!body || !d) return;
    const targetFoot = k.target === null ? '<a href="#/app/retail/settings">Set a sales target</a>' : `${U.money(k.sales)} actual of ${U.money(k.target)}`;
    const targetValue = k.target === null ? 'Not set' : (k.target_percentage === null ? '—' : k.target_percentage + '%');
    const primary = `<div class="kpi-grid">${kpi("Today's sales", U.money(k.sales), 'wallet', 'teal', esc(d.period.from) + ' to ' + esc(d.period.to))}${kpi('Total transactions', U.num(k.transactions), 'cart', '', 'Confirmed branch sales')}${kpi('Average transaction', U.money(k.average), 'chart', '', 'Sales ÷ transactions')}${kpi('Gross profit', k.gross_profit_available ? U.money(k.gross_profit) : 'Not recorded', 'chart', k.gross_profit_available ? 'teal' : 'amber', k.gross_profit_available ? 'Sale-time costs captured' : 'Add sale-time costs to new POS sales')}</div>`;
    const target = `<div class="card target-card"><div class="card-header"><h2>Sales target versus actual</h2><a class="btn btn-sm btn-ghost" href="#/app/retail/settings">Settings</a></div><div class="target-body"><strong>${targetValue}</strong><p>${targetFoot}</p>${k.target ? `<div class="progress"><div class="progress-bar" style="width:${Math.min(100, Math.max(0, k.target_percentage || 0))}%"></div></div>` : ''}</div></div>`;
    const collections = `<div class="collection-grid retail-collections">${kpi('Cash collections', U.money(k.collections.cash), 'wallet', 'teal', 'Confirmed cash · separate from gateways')}${kpi('Card collections', U.money(k.collections.card), 'card', '', 'Confirmed payment method')}${kpi('Bank-transfer collections', U.money(k.collections.bank_transfer), 'route', '', 'Confirmed bank transfer')}</div>`;
    const operations = `<div class="kpi-grid operations-kpis">${kpi('Pending payments', U.num(k.pending_payments.count), 'clock', 'amber', U.money(k.pending_payments.amount) + ' awaiting verification')}${kpi('Active cashiers', U.num(k.active_cashiers), 'users', '', 'Active branch staff')}${kpi('Low-stock products', U.num(k.low_stock), 'alert', 'amber', 'At or below reorder level')}${kpi('Out-of-stock products', U.num(k.out_of_stock), 'alert', 'red', 'Zero available quantity')}${kpi('Expiring products', U.num(k.expiring), 'clock', 'amber', 'Batches within expiry window')}${kpi('Inventory valuation', U.money(k.inventory_value), 'layers', 'teal', 'Stock × recorded unit cost')}${kpi('Pending approvals', U.num(k.pending_approvals), 'check', 'amber', 'Open branch requests')}${kpi('Branch expenses', U.money(k.expenses), 'wallet', '', 'Approved expenses in period')}</div>`;
    const gatewayRows = (d.gateways || []).map(g => `<div class="sum-line"><span>${esc(g.name)}</span><strong>${U.money(g.confirmed)} <small>· ${U.money(g.pending)} pending</small></strong></div>`).join('') || '<p class="muted">No gateway collections recorded.</p>';
    const charts = `<div class="grid-2"><div class="card"><div class="card-header"><h2>Sales trend · last 7 days</h2></div><div class="chart-box"><canvas id="retail-sales-chart" aria-label="Recorded sales trend"></canvas></div></div><div class="card"><div class="card-header"><h2>Collections & gateways</h2></div><div class="chart-box small-chart"><canvas id="retail-collection-chart" aria-label="Collections by payment method"></canvas></div><div class="gateway-summary">${gatewayRows}</div></div></div>`;
    const topRows = (d.top_products || []).map(p => [esc(p.name), U.num(p.quantity), U.num(p.stock)]);
    const slowRows = (d.slow_products || []).map(p => [esc(p.name), U.num(p.quantity), U.num(p.stock)]);
    const lowRows = (d.low_stock_products || []).map(p => [esc(p.name), U.num(p.stock), U.num(p.reorder), U.badge(p.status)]);
    const expiryRows = (d.expiring_batches || []).map(b => [esc(b.product_name), esc(b.batch_number), U.num(b.quantity), U.date(b.expiry_date)]);
    const activityRows = (d.recent_activities || []).map(a => [`<a href="${esc(a.href)}">${esc(a.reference)}</a>`, esc(a.type), esc(a.title), a.amount === null ? '—' : U.money(a.amount), U.badge(a.status), U.date(a.at)]);
    body.innerHTML = `${primary}<div class="dashboard-secondary">${target}${collections}</div>${operations}${charts}<div class="grid-2">${simpleTable('Top-selling products', ['Product', 'Units sold', 'On hand'], topRows, 'No confirmed sales in this period.')}${simpleTable('Slow-moving products', ['Product', 'Units sold', 'On hand'], slowRows, 'No catalogue records.')}</div><div class="grid-2">${simpleTable('Low-stock products', ['Product', 'On hand', 'Reorder', 'Status'], lowRows, 'No low-stock products.')}${simpleTable('Expiring batches', ['Product', 'Batch', 'Qty', 'Expiry'], expiryRows, 'No batches in the expiry window.')}</div>${simpleTable('Recent activities', ['Reference', 'Type', 'Detail', 'Amount', 'Status', 'At'], activityRows, 'No recent branch activity.')}`;
    U.chart(document.getElementById('retail-sales-chart'), 'line', { labels: d.trend.labels, datasets: [{ label: 'Sales (₦)', data: d.trend.values, borderColor: '#0F9D8A', backgroundColor: 'rgba(15,157,138,.12)', fill: true, tension: .35 }] }, { plugins: { legend: { display: false } } });
    U.chart(document.getElementById('retail-collection-chart'), 'doughnut', { labels: ['Cash', 'Card', 'Bank transfer'], datasets: [{ data: [k.collections.cash, k.collections.card, k.collections.bank_transfer], backgroundColor: ['#0F9D8A', '#10243A', '#D99024'] }] });
  }
  function exportDashboard() {
    if (!state.dashboard) return U.toast('Dashboard data is not loaded.', 'warning');
    downloadCsv('branch-activity.csv', [c('reference', 'Reference'), c('type', 'Type'), c('title', 'Detail'), c('amount', 'Amount'), c('status', 'Status'), c('at', 'At')], state.dashboard.recent_activities || []);
  }

  async function reportPage(key) {
    const m = moduleFor(key), type = m.report;
    const today = new Date(), from = new Date(today.getTime() - 29 * 86400000).toISOString().slice(0, 10), to = today.toISOString().slice(0, 10);
    const filters = state.reportFilters && state.reportFilters[key] || { from, to, q: '', page: 1 };
    state.reportFilters = state.reportFilters || {}; state.reportFilters[key] = filters;
    root().querySelector('#page-content').innerHTML = pageHead(m, `<button type="button" class="btn btn-outline" data-report-export>${U.icon('download')} Export</button>`) + `<form class="card dashboard-date-filter" data-report-filters><label>From <input class="input" type="date" name="from" value="${esc(filters.from)}"></label><label>To <input class="input" type="date" name="to" value="${esc(filters.to)}"></label><button class="btn btn-primary btn-sm" type="submit">Apply date range</button></form><div id="report-body">${loadingBody(m.label)}</div>`;
    bindCommon(key);
    root().querySelector('[data-report-filters]').addEventListener('submit', e => { e.preventDefault(); const data = new FormData(e.target); filters.from = data.get('from'); filters.to = data.get('to'); filters.page = 1; reportPage(key); });
    root().querySelector('[data-report-export]').addEventListener('click', () => { if (state.report) downloadCsv(key + '.csv', reportColumns[type], state.report.rows || []); });
    try {
      const res = await API.retailReport(type, branchParams(filters));
      if (state.active !== key) return;
      state.report = { key, type, rows: res.data || [], summary: res.summary || {}, meta: res.meta || {}, filters }; renderReport();
    } catch (e) {
      if (state.active !== key) return;
      const host = root().querySelector('#report-body'); if (host) host.innerHTML = errorBody(e, true);
      const b = host && host.querySelector('[data-retry]'); if (b) b.addEventListener('click', () => reportPage(key));
    }
  }
  function renderReport() {
    const r = state.report, body = root().querySelector('#report-body'); if (!body || !r) return;
    const columns = reportColumns[r.type], q = (r.filters.q || '').toLowerCase();
    const rows = r.rows.filter(row => !q || JSON.stringify(row).toLowerCase().includes(q));
    const perPage = 10, pages = Math.max(1, Math.ceil(rows.length / perPage)), page = Math.min(pages, r.filters.page || 1); r.filters.page = page;
    const pageRows = rows.slice((page - 1) * perPage, page * perPage);
    const summary = Object.entries(r.summary).map(([key, value]) => `<div class="summary-chip"><span>${esc(key.replaceAll('_', ' '))}</span><strong>${typeof value === 'number' && /sales|value|balance|spent|profit|debt/.test(key) ? U.money(value) : U.num(value)}</strong></div>`).join('');
    body.innerHTML = `<div class="summary-chips">${summary}</div><div class="card filter-card"><label class="report-search">Search report<input class="input" type="search" data-report-search value="${esc(r.filters.q || '')}" placeholder="Search these API rows…"></label></div><div class="table-card"><div class="table-wrap"><table class="table retail-table"><thead><tr>${columns.map(c => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${pageRows.length ? pageRows.map(row => `<tr>${columns.map(c => `<td>${cell(row, c)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${columns.length}" class="table-empty">No report rows match this search.</td></tr>`}</tbody></table></div><div class="pagination"><span>${rows.length} row(s)</span><div class="pagination-btns"><button class="btn btn-sm btn-outline" data-report-page="prev" ${page <= 1 ? 'disabled' : ''}>Prev</button><span>Page ${page} / ${pages}</span><button class="btn btn-sm btn-outline" data-report-page="next" ${page >= pages ? 'disabled' : ''}>Next</button></div></div></div>`;
    const search = body.querySelector('[data-report-search]'); search.addEventListener('input', () => { r.filters.q = search.value; r.filters.page = 1; renderReport(); const input = body.querySelector('[data-report-search]'); input.focus(); input.setSelectionRange(input.value.length, input.value.length); });
    body.querySelectorAll('[data-report-page]').forEach(b => b.addEventListener('click', () => { r.filters.page += b.dataset.reportPage === 'next' ? 1 : -1; renderReport(); }));
  }

  async function settingsPage() {
    const m = moduleFor('settings');
    root().querySelector('#page-content').innerHTML = pageHead(m, '') + `<div id="settings-body">${loadingBody('branch settings')}</div>`;
    try {
      const res = await API.retailSettings(branchParams());
      if (state.active !== 'settings') return;
      state.settings = res.data; state.settings.access = null;
      if (state.settings.can_manage_access) { try { state.settings.access = (await API.retailBranchAccess(branchParams())).data || []; } catch (_) { state.settings.access = []; } }
      if (state.active === 'settings') renderSettings();
    } catch (e) {
      if (state.active !== 'settings') return;
      const host = root().querySelector('#settings-body'); if (host) host.innerHTML = errorBody(e, true);
      const b = host && host.querySelector('[data-retry]'); if (b) b.addEventListener('click', settingsPage);
    }
  }
  function renderSettings() {
    const s = state.settings, body = root().querySelector('#settings-body'); if (!body || !s) return;
    const fields = [['address', 'Branch address', 'text'], ['sales_target', 'Sales target (₦)', 'number'], ['currency', 'Currency', 'text'], ['timezone', 'Timezone', 'text'], ['expiry_days', 'Expiry alert window (days)', 'number'], ['variance_threshold', 'Cash variance alert threshold (₦)', 'number'], ['receipt_footer', 'Receipt footer', 'textarea'], ['notification_email', 'Notification email', 'email']];
    body.innerHTML = `<form class="card settings-form" data-settings-form><div class="card-header"><div><h2>Branch preferences</h2><p>Changes are saved to Laravel for ${esc(s.branch)}.</p></div></div><div class="form-grid">${fields.map(([name, label, type]) => `<label class="field"><span>${esc(label)}</span><input class="input" name="${name}" type="${type}" value="${esc(s[name] === null || s[name] === undefined ? '' : s[name])}"></label>`).join('')}</div><div class="form-error alert alert-danger" hidden></div><div class="filter-actions"><button class="btn btn-primary" type="submit">Save branch settings</button></div></form>${s.can_manage_access ? `<div class="card access-card"><div class="card-header"><div><h2>Additional branch access</h2><p>Explicit grants for non-head-office users in this business.</p></div></div><form class="access-grant" data-access-form><input class="input" name="branch" value="${esc(s.branch)}" aria-label="Branch to grant" required><input class="input" name="email" type="email" placeholder="manager@business.com" aria-label="Manager email" required><button class="btn btn-primary" type="submit">Grant access</button></form><div class="table-wrap"><table class="table"><thead><tr><th>User</th><th>Email</th><th>Branch</th><th></th></tr></thead><tbody>${(s.access || []).length ? s.access.map(a => `<tr><td>${esc(a.name)}</td><td>${esc(a.email)}</td><td>${esc(a.branch)}</td><td><button class="btn btn-sm btn-danger" data-revoke="${a.id}">Revoke</button></td></tr>`).join('') : '<tr><td colspan="4" class="table-empty">No additional grants for this branch.</td></tr>'}</tbody></table></div></div>` : `<div class="alert alert-info">Your assigned branch is fixed. An owner or director must explicitly grant any additional branch access.</div>`}`;
    body.querySelector('[data-settings-form]').addEventListener('submit', async e => {
      e.preventDefault(); const form = e.target, data = new FormData(form), payload = {};
      fields.forEach(([name, , type]) => { payload[name] = data.get(name) === '' ? null : (type === 'number' ? Number(data.get(name)) : data.get(name)); });
      const error = form.querySelector('.form-error'), button = form.querySelector('[type="submit"]'); error.hidden = true; button.disabled = true;
      try { await API.saveRetailSettings(payload, branchParams()); U.toast('Branch settings saved.', 'success'); await settingsPage(); }
      catch (err) { error.textContent = err.message; error.hidden = false; button.disabled = false; }
    });
    const accessForm = body.querySelector('[data-access-form]');
    if (accessForm) accessForm.addEventListener('submit', async e => { e.preventDefault(); const data = new FormData(accessForm), button = accessForm.querySelector('button'); button.disabled = true; try { await API.createRetailBranchAccess({ branch: data.get('branch'), email: data.get('email') }, branchParams({ branch: data.get('branch') })); U.toast('Branch access granted.', 'success'); await settingsPage(); } catch (err) { U.toast(err.message, 'error'); button.disabled = false; } });
    body.querySelectorAll('[data-revoke]').forEach(b => b.addEventListener('click', async () => { b.disabled = true; try { await API.deleteRetailBranchAccess(b.dataset.revoke, branchParams()); U.toast('Access grant revoked.', 'success'); await settingsPage(); } catch (e) { U.toast(e.message, 'error'); b.disabled = false; } }));
  }

  async function loadTopbar() {
    if (!useRetailShell()) return;
    const pop = document.getElementById('notif-pop'), button = document.getElementById('btn-notif');
    if (!pop || !button) return;
    try {
      const res = await API.retailNotifications(branchParams({ per_page: 5 })); const rows = res.data || [];
      const count = button.querySelector('.count'); if (count) { count.textContent = res.unread || 0; count.hidden = !res.unread; }
      pop.innerHTML = `<div class="popover-head">Branch alerts <button class="btn btn-sm btn-ghost" id="notif-clear">Mark all read</button></div>${rows.length ? rows.map(n => `<a class="popover-item" href="#/app/retail/notifications"><strong>${esc(n.title)}</strong><small>${esc(n.message)}</small></a>`).join('') : '<div class="popover-item">No branch alerts.</div>'}`;
      const clear = pop.querySelector('#notif-clear'); if (clear) clear.addEventListener('click', async e => { e.stopPropagation(); clear.disabled = true; try { await API.readRetailNotifications(null, branchParams()); await loadTopbar(); } catch (err) { U.toast(err.message, 'error'); clear.disabled = false; } });
    } catch (_) { const count = button.querySelector('.count'); if (count) count.hidden = true; pop.innerHTML = '<div class="popover-item">Notifications are unavailable until the Laravel API connects.</div>'; }
  }
  async function globalSearch(q) { const res = await API.retailSearch(q, branchParams()); return res.data || []; }

  global.RetailPages = { modules, nav, render, moduleFor, pageHead, bindCommon, isRetailManager, isRetailRoute, useRetailShell, canAccess, currentBranch, branchParams, loadTopbar, globalSearch, state };
})(window);
