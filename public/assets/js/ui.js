/* ==========================================================================
   MANAB-IBO Reusable UI Components
   Safe rendering, inline SVG icons, toasts, modals, data tables, charts.
   ========================================================================== */
(function (global) {
  'use strict';

  const PATHS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.4 11.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.5L22 7H6"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    users: '<path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 20v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    truck: '<path d="M1 4h14v12H1zM15 8h4l4 4v4h-8"/><circle cx="5.5" cy="18" r="2"/><circle cx="18.5" cy="18" r="2"/>',
    wallet: '<path d="M20 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h15a2 2 0 0 0 2-2v-3"/><path d="M16 12h6v5h-6a2.5 2.5 0 0 1 0-5Z"/>',
    badge: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 17c1-2 3-3 5-3s4 1 5 3"/>',
    megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h3l8 5V5L7 10H4a1 1 0 0 0-1 1Z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
    factory: '<path d="M2 20V10l6 4V10l6 4V4h8v16H2Z"/><path d="M18 10h2M18 14h2"/>',
    route: '<circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M9 19h6a4 4 0 0 0 0-8H9a4 4 0 0 1 0-8h6"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 4 3 5-7"/>',
    crown: '<path d="m3 8 4 4 5-7 5 7 4-4-2 11H5L3 8Z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    check: '<path d="m5 13 4 4L19 7"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    printer: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r="1"/>',
    wifiOff: '<path d="M1 1l22 22M16.7 12.8a10 10 0 0 0-2.1-1.2M5 12.5a10 10 0 0 1 5.2-2.6M8.5 16a5 5 0 0 1 4.2-1.2M12 20h.01"/>',
    cloud: '<path d="M18 10h-1.3A7 7 0 1 0 5 15h13a4 4 0 0 0 0-8Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    spark: '<path d="m12 3 1.9 5.6L20 10l-6.1 1.4L12 17l-1.9-5.6L4 10l6.1-1.4L12 3Z"/>',
    store: '<path d="M3 9 5 3h14l2 6v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V9Z"/><path d="M5 14v7h14v-7M10 21v-5h4v5"/>',
    pill: '<path d="m10.5 20.5-8-8a4.95 4.95 0 0 1 7-7l8 8a4.95 4.95 0 0 1-7 7Z"/><path d="m8.5 8.5 7 7"/>',
    chef: '<path d="M6 14a4 4 0 0 1-1-7.9A5 5 0 0 1 14.5 5a4 4 0 0 1 4.5 4 4 4 0 0 1-1 5V21H6V14Z"/>',
    shirt: '<path d="m8 3 4 3 4-3 5 3-2 5-2-1v11H7V10l-2 1-2-5 5-3Z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-.9.7-1.5 1.2-1.5 2.5M12 17h.01"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 7"/><path d="M21 3v4h-4"/>',
    receipt: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2Z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    tag: '<path d="M20 13 13 20l-9-9V4h7Z"/><circle cx="8" cy="8" r="1"/>',
    package: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="M3 8v9l9 5 9-5V8M12 13v9"/>',
    star: '<path d="m12 2 3 6 7 .9-5 4.8 1.3 6.8L12 17.3l-6.3 3.2L7 13.7 2 8.9 9 8Z"/>',
    clipboard: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h4"/>'
  };

  function icon(name, cls) {
    const p = PATHS[name] || PATHS.info;
    return `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function money(value, currency) {
    const n = Number(value || 0);
    const code = currency || (global.MIBOS_CONFIG && MIBOS_CONFIG.currency) || 'NGN';
    try { return new Intl.NumberFormat('en-NG', { style: 'currency', currency: code, maximumFractionDigits: 2 }).format(n); }
    catch (_) { return code + ' ' + n.toLocaleString('en-NG', { maximumFractionDigits: 2 }); }
  }

  function num(value) { return Number(value || 0).toLocaleString('en-NG'); }
  function date(value) { if (!value) return '—'; const d = new Date(value); return isNaN(d) ? '—' : d.toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' }); }
  function initials(name) { return String(name || '?').trim().split(/\s+/).slice(0, 2).map(s => s[0] || '').join('').toUpperCase(); }
  function uid(prefix) { return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }

  function badge(status, text) {
    const s = String(status || '').toLowerCase();
    const map = { active: 'success', paid: 'success', completed: 'success', confirmed: 'success', approved: 'success', in_stock: 'success',
      pending: 'warning', low: 'warning', low_stock: 'warning', draft: 'info', processing: 'info', suspended: 'info',
      failed: 'danger', out: 'danger', out_of_stock: 'danger', overdue: 'danger', rejected: 'danger', cancelled: 'danger' };
    return `<span class="badge badge-${map[s] || 'neutral'}">${escapeHtml(text || s.replace(/_/g, ' '))}</span>`;
  }

  function demoBanner(text) {
    if (global.MIBOS_CONFIG && MIBOS_CONFIG.liveMode) return '';
    return `<div class="alert alert-warning mb-4" role="status">${icon('alert')}<div><strong>Development demo data.</strong> ${escapeHtml(text || 'Figures below are illustrative sample records, not production data. Connect the Laravel backend in config.js to display live data.')}</div></div>`;
  }

  function emptyState(title, message, actionHtml) {
    return `<div class="empty-state">${icon('box')}<h4>${escapeHtml(title || 'Nothing here yet')}</h4><p>${escapeHtml(message || 'Records will appear once they are added.')}</p>${actionHtml || ''}</div>`;
  }

  function toast(message, type) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' toast-' + type : '');
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = icon(type === 'error' ? 'alert' : type === 'warning' ? 'alert' : 'check') + `<div>${escapeHtml(message)}</div><button type="button" aria-label="Dismiss notification">&times;</button>`;
    el.querySelector('button').addEventListener('click', () => el.remove());
    root.appendChild(el);
    setTimeout(() => el.remove(), 4500);
  }

  /* Modal ---------------------------------------------------------------- */
  function modal({ title, body, footer, size, onOpen }) {
    const root = document.getElementById('modal-root');
    root.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.setAttribute('role', 'presentation');
    wrap.innerHTML = `<div class="modal ${size === 'lg' ? 'modal-lg' : ''}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title || 'Dialog')}">
      <div class="modal-header"><h3>${escapeHtml(title || 'Dialog')}</h3><button type="button" class="icon-btn" data-close aria-label="Close dialog">${icon('x')}</button></div>
      <div class="modal-body">${body || ''}</div>
      ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
    </div>`;
    root.appendChild(wrap);
    const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', onKey);
    if (onOpen) onOpen(wrap.querySelector('.modal'), close);
    const first = wrap.querySelector('input, select, textarea, button');
    if (first) first.focus();
    return { el: wrap.querySelector('.modal'), close };
  }

  function confirmDialog(title, message, onConfirm, confirmLabel) {
    modal({
      title: title || 'Confirm action',
      body: `<p>${escapeHtml(message || 'Are you sure?')}</p>`,
      footer: `<button type="button" class="btn btn-outline" data-close>Cancel</button><button type="button" class="btn btn-danger" data-confirm>${escapeHtml(confirmLabel || 'Confirm')}</button>`,
      onOpen(el, close) { el.querySelector('[data-confirm]').addEventListener('click', () => { close(); onConfirm(); }); }
    });
  }

  /* Charts — Chart.js with resilient canvas fallback ---------------------- */
  const chartInstances = new WeakMap();
  function chart(canvas, type, data, options) {
    if (!canvas) return;
    const old = chartInstances.get(canvas);
    if (old && typeof old.destroy === 'function') old.destroy();
    if (global.Chart) {
      const inst = new global.Chart(canvas.getContext('2d'), {
        type, data,
        options: Object.assign({
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: type !== 'line' && type !== 'bar', labels: { font: { family: 'Inter', size: 11 }, boxWidth: 10 } } },
          scales: (type === 'doughnut' || type === 'pie') ? {} : {
            x: { grid: { display: false }, ticks: { font: { family: 'Inter', size: 11 }, color: '#667085' } },
            y: { beginAtZero: true, grid: { color: '#EEF1F5' }, ticks: { font: { family: 'Inter', size: 11 }, color: '#667085' } }
          }
        }, options || {})
      });
      chartInstances.set(canvas, inst);
      return inst;
    }
    // Minimal fallback when CDN is unavailable offline.
    const ctx = canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;
    const w = canvas.width = canvas.clientWidth || 400, h = canvas.height = canvas.clientHeight || 200;
    ctx.clearRect(0, 0, w, h);
    const ds = data.datasets && data.datasets[0];
    const vals = ds ? (ds.data || []) : [];
    const max = Math.max.apply(null, vals.concat([1]));
    const barW = (w - 40) / Math.max(vals.length, 1);
    vals.forEach((v, i) => {
      const bh = (v / max) * (h - 50);
      ctx.fillStyle = (ds.backgroundColor && ds.backgroundColor[i]) || (typeof ds.backgroundColor === 'string' ? ds.backgroundColor : '#0F9D8A');
      if (typeof ctx.fillStyle !== 'string') ctx.fillStyle = '#0F9D8A';
      ctx.fillRect(24 + i * barW + 4, h - 28 - bh, Math.max(barW - 10, 4), bh);
    });
    ctx.fillStyle = '#667085'; ctx.font = '11px Inter, sans-serif';
    ctx.fillText('Chart.js offline — showing simplified view', 12, 16);
  }

  /* Data table with search, filter, sort, pagination and bulk selection ---- */
  function dataTable(container, config) {
    const state = { q: '', page: 1, pageSize: config.pageSize || 8, sortKey: config.sortKey || null, sortDir: 'asc', filters: {}, selected: new Set() };
    let rows = (config.rows || []).slice();

    function filtered() {
      let out = rows.filter(r => {
        if (state.q) {
          const hay = Object.values(r).join(' ').toLowerCase();
          if (!hay.includes(state.q.toLowerCase())) return false;
        }
        for (const [k, v] of Object.entries(state.filters)) {
          if (v && v !== 'all' && String(r[k]) !== String(v)) return false;
        }
        return true;
      });
      if (state.sortKey) {
        out.sort((a, b) => {
          const x = a[state.sortKey], y = b[state.sortKey];
          const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x || '').localeCompare(String(y || ''));
          return state.sortDir === 'asc' ? cmp : -cmp;
        });
      }
      return out;
    }

    function render() {
      const all = filtered();
      const pages = Math.max(1, Math.ceil(all.length / state.pageSize));
      if (state.page > pages) state.page = pages;
      const pageRows = all.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
      const cols = config.columns;
      const filterHtml = (config.filters || []).map(f => `<select class="select" data-filter="${escapeHtml(f.key)}" aria-label="${escapeHtml(f.label)}">
        <option value="all">${escapeHtml(f.label)}: All</option>
        ${(f.options || []).map(o => `<option value="${escapeHtml(o.value)}" ${state.filters[f.key] === String(o.value) ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}
      </select>`).join('');

      container.innerHTML = `<div class="card">
        <div class="toolbar">
          <input class="input search-input" type="search" data-search placeholder="${escapeHtml(config.searchPlaceholder || 'Search records...')}" aria-label="Search ${escapeHtml(config.title || 'records')}" value="${escapeHtml(state.q)}">
          ${filterHtml}
          ${config.toolbarExtra || ''}
        </div>
        ${config.bulkActions && state.selected.size ? `<div class="bulk-bar"><span>${state.selected.size} selected</span>${config.bulkActions.map(a => `<button type="button" class="btn btn-sm btn-outline" data-bulk="${escapeHtml(a.key)}">${escapeHtml(a.label)}</button>`).join('')}<button type="button" class="btn btn-sm btn-ghost" data-clear-sel>Clear</button></div>` : ''}
        <div class="table-wrap"><table class="table mobile-cards ${config.compact ? 'table-compact' : ''}">
          <thead><tr>
            ${config.bulkActions ? '<th style="width:36px"><input type="checkbox" data-select-all aria-label="Select all on page"></th>' : ''}
            ${cols.map(c => `<th class="${c.sortable !== false ? 'sortable' : ''} ${c.num ? 'num' : ''}" data-sort="${escapeHtml(c.key)}">${escapeHtml(c.label)}${state.sortKey === c.key ? (state.sortDir === 'asc' ? ' ↑' : ' ↓') : ''}</th>`).join('')}
            ${config.actions ? `<th class="text-right">Actions</th>` : ''}
          </tr></thead>
          <tbody>${pageRows.length ? pageRows.map((r, i) => `<tr data-row="${i}">
            ${config.bulkActions ? `<td data-label=""><input type="checkbox" data-select="${escapeHtml(r.id)}" ${state.selected.has(String(r.id)) ? 'checked' : ''} aria-label="Select ${escapeHtml(r.id)}"></td>` : ''}
            ${cols.map(c => `<td class="${c.num ? 'num' : ''}" data-label="${escapeHtml(c.label)}">${c.render ? c.render(r) : escapeHtml(r[c.key])}</td>`).join('')}
            ${config.actions ? `<td class="text-right" data-label="Actions">${config.actions(r)}</td>` : ''}
          </tr>`).join('') : `<tr><td class="table-empty" colspan="${cols.length + (config.bulkActions ? 1 : 0) + (config.actions ? 1 : 0)}">${escapeHtml(config.emptyText || 'No matching records found.')}</td></tr>`}</tbody>
        </table></div>
        <div class="pagination"><span>Showing ${all.length ? (state.page - 1) * state.pageSize + 1 : 0}–${Math.min(state.page * state.pageSize, all.length)} of ${all.length}</span>
          <div class="pagination-btns">
            <button type="button" class="btn btn-sm btn-outline" data-page="prev" ${state.page <= 1 ? 'disabled' : ''}>${icon('chevronLeft')} Prev</button>
            <span style="padding:5px 8px">Page ${state.page} / ${pages}</span>
            <button type="button" class="btn btn-sm btn-outline" data-page="next" ${state.page >= pages ? 'disabled' : ''}>Next ${icon('chevronRight')}</button>
          </div>
        </div>
      </div>`;

      container.querySelector('[data-search]').addEventListener('input', e => { state.q = e.target.value; state.page = 1; render(); const inp = container.querySelector('[data-search]'); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); });
      container.querySelectorAll('[data-filter]').forEach(el => el.addEventListener('change', e => { state.filters[e.target.dataset.filter] = e.target.value; state.page = 1; render(); }));
      container.querySelectorAll('[data-sort]').forEach(el => el.addEventListener('click', e => { const k = e.currentTarget.dataset.sort; state.sortDir = state.sortKey === k && state.sortDir === 'asc' ? 'desc' : 'asc'; state.sortKey = k; render(); }));
      container.querySelectorAll('[data-page]').forEach(el => el.addEventListener('click', e => { state.page += e.currentTarget.dataset.page === 'next' ? 1 : -1; render(); }));
      container.querySelectorAll('[data-select]').forEach(el => el.addEventListener('change', e => {
        const id = e.target.dataset.select;
        if (e.target.checked) state.selected.add(id); else state.selected.delete(id);
        render();
      }));
      const allBox = container.querySelector('[data-select-all]');
      if (allBox) allBox.addEventListener('change', e => {
        pageRows.forEach(r => e.target.checked ? state.selected.add(String(r.id)) : state.selected.delete(String(r.id)));
        render();
      });
      const clear = container.querySelector('[data-clear-sel]');
      if (clear) clear.addEventListener('click', () => { state.selected.clear(); render(); });
      container.querySelectorAll('[data-bulk]').forEach(el => el.addEventListener('click', () => {
        if (config.onBulk) config.onBulk(el.dataset.bulk, Array.from(state.selected));
        state.selected.clear(); render();
      }));
      if (config.onRowAction) container.querySelectorAll('[data-action]').forEach(el => el.addEventListener('click', () => {
        const row = rows.find(r => String(r.id) === el.dataset.id);
        if (row) config.onRowAction(el.dataset.action, row, render);
      }));
    }

    render();
    return { refresh(newRows) { if (newRows) rows = newRows; render(); }, state };
  }

  global.UI = {
    icon, escapeHtml, money, num, date, initials, uid, badge, demoBanner, emptyState,
    toast, modal, confirmDialog, chart, dataTable, PATHS
  };
})(window);
