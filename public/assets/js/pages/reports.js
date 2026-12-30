/* MANAB-IBO Reports & Analytics */
(function (global) {
  'use strict';
  const U = global.UI;
  const root = () => document.getElementById('app-root');

  function reportsPage() {
    const reports = [
      { key: 'sales', title: 'Sales Report', desc: 'Daily, weekly and monthly sales by branch and category.', icon: 'cart' },
      { key: 'inventory', title: 'Inventory Report', desc: 'Stock levels, valuation and low-stock alerts.', icon: 'layers' },
      { key: 'profitLoss', title: 'Profit & Loss', desc: 'Income, expenses and net profit by period.', icon: 'chart' },
      { key: 'expenses', title: 'Expenses Report', desc: 'Expense breakdown by account and branch.', icon: 'card' },
      { key: 'cashflow', title: 'Cash Flow', desc: 'Cash in, cash out and balance over time.', icon: 'wallet' },
      { key: 'customers', title: 'Customers Report', desc: 'Top customers, groups and debt aging.', icon: 'users' },
      { key: 'suppliers', title: 'Suppliers Report', desc: 'Purchase history and supplier balances.', icon: 'truck' },
      { key: 'employees', title: 'Employees Report', desc: 'Attendance, payroll and performance.', icon: 'badge' },
      { key: 'commissions', title: 'Commissions Report', desc: 'Marketer targets and commission payouts.', icon: 'megaphone' },
      { key: 'production', title: 'Production Report', desc: 'Batches, output and material consumption.', icon: 'factory' },
      { key: 'branches', title: 'Branches Report', desc: 'Branch-by-branch performance comparison.', icon: 'store' }
    ];
    root().querySelector('#page-content').innerHTML = `
      <div class="page-head"><div><h1>Reports & Analytics</h1><p>Generate, export and schedule business reports.</p></div><div class="page-actions"><button class="btn btn-outline" id="btn-schedule">${U.icon('clock')} Schedule report</button></div></div>
      ${U.demoBanner('Report figures are illustrative development samples.')}
      <div class="card" style="margin-bottom:20px"><div class="card-header"><h2>Sales overview</h2><span class="demo-tag">Demo data</span></div><div class="chart-box"><canvas id="ch-report" aria-label="Sales overview chart"></canvas></div></div>
      <div class="grid-3">${reports.map(r => `<div class="feature-card card"><div class="feature-icon">${U.icon(r.icon)}</div><h3>${r.title}</h3><p>${r.desc}</p><button class="btn btn-sm btn-outline" data-report="${r.key}" style="margin-top:12px">${U.icon('download')} Generate</button></div>`).join('')}</div>`;
    const trend = Store.DEMO.salesTrend;
    U.chart(document.getElementById('ch-report'), 'bar', { labels: trend.labels, datasets: [{ label: 'Sales (₦)', data: trend.values, backgroundColor: '#0F9D8A', borderRadius: 6 }] }, { plugins: { legend: { display: false } } });
    root().querySelectorAll('[data-report]').forEach(b => b.addEventListener('click', async () => {
      if (MIBOS_CONFIG.liveMode && API.isLive()) {
        try {
          const report = await API.generateReport(b.dataset.report, 'csv');
          U.toast('Report generated (' + report.id + '). Downloading CSV...', 'success');
          const url = API.reportDownloadUrl(report.id);
          if (url) global.open(url, '_blank');
        } catch (e) { U.toast('Report failed: ' + e.message, 'error'); }
      } else U.toast('Demo mode: ' + b.dataset.report + ' report generation is simulated.', 'warning');
    }));
    document.getElementById('btn-schedule').addEventListener('click', () => U.toast(MIBOS_CONFIG.liveMode ? 'Report scheduling is not configured on the server yet.' : 'Demo mode: report scheduling is simulated.', 'warning'));
  }

  global.ReportPages = { reportsPage };
})(window);
