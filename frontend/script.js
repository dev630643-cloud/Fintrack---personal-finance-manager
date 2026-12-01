/**
 * FinTrack – script.js
 * Personal Finance Manager
 * Vanilla JavaScript | Express API | Chart.js
 * ==============================================
 */

'use strict';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS & CONFIGURATION
═══════════════════════════════════════════════════════════════ */

const CATEGORIES = {
  income: ['Salary', 'Freelancing', 'Business', 'Investment', 'Other Income'],
  expense: ['Food', 'Shopping', 'Travel', 'Education', 'Bills', 'Entertainment', 'Healthcare', 'Other Expenses']
};

const CAT_COLORS = {
  'Salary':         '#3b82f6',
  'Freelancing':    '#6366f1',
  'Business':       '#ec4899',
  'Investment':     '#10b981',
  'Other Income':   '#6b7280',
  'Food':           '#f97316',
  'Shopping':       '#f43f5e',
  'Travel':         '#38bdf8',
  'Education':      '#818cf8',
  'Bills':          '#ef4444',
  'Entertainment':  '#d946ef',
  'Healthcare':     '#22c55e',
  'Other Expenses': '#94a3b8'
};

const CAT_ICON_CLASS = {
  'Salary':         'cat-salary',
  'Freelancing':    'cat-freelancing',
  'Business':       'cat-business',
  'Investment':     'cat-investment',
  'Other Income':   'cat-other-inc',
  'Food':           'cat-food',
  'Shopping':       'cat-shopping',
  'Travel':         'cat-travel',
  'Education':      'cat-education',
  'Bills':          'cat-bills',
  'Entertainment':  'cat-entertain',
  'Healthcare':     'cat-healthcare',
  'Other Expenses': 'cat-other-exp'
};

const CAT_ICONS = {
  'Salary':         'ri-briefcase-line',
  'Freelancing':    'ri-code-line',
  'Business':       'ri-store-line',
  'Investment':     'ri-stock-line',
  'Other Income':   'ri-coins-line',
  'Food':           'ri-restaurant-line',
  'Shopping':       'ri-shopping-bag-line',
  'Travel':         'ri-flight-takeoff-line',
  'Education':      'ri-graduation-cap-line',
  'Bills':          'ri-file-list-3-line',
  'Entertainment':  'ri-movie-line',
  'Healthcare':     'ri-heart-pulse-line',
  'Other Expenses': 'ri-more-line'
};

const STORAGE_KEYS = {
  theme:        'ft_theme'
};

/* ═══════════════════════════════════════════════════════════════
   STATE
═══════════════════════════════════════════════════════════════ */

let state = {
  transactions: [],
  budgets:      [],
  goals:        [],
  theme:        'light',
  summary:      null,
  reportSummary: null
};

// Chart instances
let monthlyChart   = null;
let categoryChart  = null;
let emiChart       = null;
let ciChart        = null;
let reportTrendChart = null;
let reportCatChart = null;

// Confirm dialog callback
let confirmCallback = null;

/* ═══════════════════════════════════════════════════════════════
   UTILITY FUNCTIONS
═══════════════════════════════════════════════════════════════ */

/** Format number as Indian Rupee string */
function formatINR(amount) {
  if (isNaN(amount)) return '₹0';
  return '₹' + Number(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

/** Format date string (YYYY-MM-DD) to readable date */
function formatDate(dateStr) {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return dateStr; }
}

/** Get current YYYY-MM string */
function currentYearMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Get month label (e.g., "November 2026") */
function monthLabel(ym) {
  if (!ym) return '';
  const [y, m] = ym.split('-');
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/** Get last 6 year-month strings */
function last6Months() {
  const result = [];
  const d = new Date();
  for (let i = 5; i >= 0; i--) {
    const dd = new Date(d.getFullYear(), d.getMonth() - i, 1);
    result.push(`${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, '0')}`);
  }
  return result;
}

/** Filter transactions by year-month */
function txnsByMonth(ym) {
  return state.transactions.filter(t => t.date.startsWith(ym));
}

/**
 * Reload every API-backed collection after startup or a successful mutation.
 * The server owns persistence; browser storage is reserved for the theme.
 */
async function reloadData(month = currentYearMonth()) {
  const [transactions, goals, budgets, summary] = await Promise.all([
    window.FinTrackAPI.getTransactions(),
    window.FinTrackAPI.getGoals(),
    window.FinTrackAPI.getBudgets(month),
    window.FinTrackAPI.getSummary(currentYearMonth())
  ]);
  state.transactions = transactions;
  state.goals = goals;
  state.budgets = budgets;
  state.summary = summary;
}

async function reloadBudgets(month) {
  state.budgets = await window.FinTrackAPI.getBudgets(month);
  renderBudget();
}

async function refreshAppData() {
  const month = document.getElementById('budget-filter-month')?.value || currentYearMonth();
  await reloadData(month);
  const reportMonth = document.getElementById('report-month-selector')?.value || currentYearMonth();
  state.reportSummary = reportMonth === currentYearMonth()
    ? state.summary
    : await window.FinTrackAPI.getSummary(reportMonth);
  renderAll();
}

/** Compute totals from a transaction array */
function computeTotals(txns) {
  let income = 0, expense = 0;
  txns.forEach(t => {
    if (t.type === 'income') income += Number(t.amount);
    else expense += Number(t.amount);
  });
  const balance = income - expense;
  const savingsRate = income > 0 ? ((income - expense) / income * 100) : 0;
  return { income, expense, balance, savingsRate };
}

/** Get expenses per category for a list of transactions */
function expensesByCategory(txns) {
  const map = {};
  txns.filter(t => t.type === 'expense').forEach(t => {
    map[t.category] = (map[t.category] || 0) + Number(t.amount);
  });
  return map;
}

/* ═══════════════════════════════════════════════════════════════
   TOAST NOTIFICATIONS
═══════════════════════════════════════════════════════════════ */

function showToast(message, type = 'success', duration = 3500) {
  const container = document.getElementById('toast-container');
  const icons = {
    success: 'ri-checkbox-circle-line',
    error:   'ri-error-warning-line',
    info:    'ri-information-line',
    warning: 'ri-alert-line'
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const icon = document.createElement('i');
  icon.className = icons[type] || icons.info;
  const text = document.createElement('span');
  text.textContent = message;
  toast.append(icon, text);
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-out');
    toast.addEventListener('animationend', () => toast.remove());
  }, duration);
}

/* ═══════════════════════════════════════════════════════════════
   CONFIRM DIALOG
═══════════════════════════════════════════════════════════════ */

function showConfirm(title, message, onConfirm) {
  document.getElementById('confirm-title').textContent   = title;
  document.getElementById('confirm-message').textContent = message;
  document.getElementById('confirm-overlay').classList.remove('hidden');
  confirmCallback = onConfirm;
}

function hideConfirm() {
  document.getElementById('confirm-overlay').classList.add('hidden');
  confirmCallback = null;
}

document.getElementById('confirm-cancel-btn').addEventListener('click', hideConfirm);
document.getElementById('confirm-ok-btn').addEventListener('click', () => {
  if (confirmCallback) confirmCallback();
  hideConfirm();
});

/* ═══════════════════════════════════════════════════════════════
   THEME TOGGLE
═══════════════════════════════════════════════════════════════ */

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  state.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  } catch (error) {
    console.warn('Could not save theme preference:', error);
  }

  const isDark = theme === 'dark';
  const icon  = isDark ? 'ri-sun-line' : 'ri-moon-line';
  const label = isDark ? 'Light Mode'  : 'Dark Mode';

  const themeIcon  = document.getElementById('theme-icon');
  const themeLabel = document.getElementById('theme-label');
  const mobileIcon = document.getElementById('mobile-theme-icon');

  if (themeIcon)  themeIcon.className  = icon;
  if (themeLabel) themeLabel.textContent = label;
  if (mobileIcon) mobileIcon.className = icon;

  // Redraw charts with new theme
  updateAllCharts();
}

function toggleTheme() {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
}

document.getElementById('theme-toggle-btn').addEventListener('click', toggleTheme);
document.getElementById('mobile-theme-toggle').addEventListener('click', toggleTheme);

/* ═══════════════════════════════════════════════════════════════
   SIDEBAR / NAVIGATION
═══════════════════════════════════════════════════════════════ */

function navigateTo(section) {
  // Hide all sections
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

  const target = document.getElementById(`section-${section}`);
  if (target) target.classList.add('active');

  const link = document.querySelector(`.nav-link[data-section="${section}"]`);
  if (link) link.classList.add('active');

  // Close sidebar on mobile
  closeSidebar();

  // Section-specific refresh
  if (section === 'dashboard')    renderDashboard();
  if (section === 'transactions') renderTransactions();
  if (section === 'budget')       renderBudget();
  if (section === 'goals')        renderGoals();
  if (section === 'reports')      renderReports();
}

// Nav links
document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    navigateTo(link.dataset.section);
  });
});

// "View All" in dashboard
document.querySelectorAll('.link-btn[data-section]').forEach(el => {
  el.addEventListener('click', e => {
    e.preventDefault();
    navigateTo(el.dataset.section);
  });
});

// Mobile sidebar
const sidebarEl  = document.getElementById('sidebar');
const overlayEl  = document.getElementById('sidebar-overlay');

function openSidebar() {
  sidebarEl.classList.add('open');
  overlayEl.classList.remove('hidden');
  overlayEl.classList.add('open');
}
function closeSidebar() {
  sidebarEl.classList.remove('open');
  overlayEl.classList.remove('open');
  overlayEl.classList.add('hidden');
}

document.getElementById('sidebar-toggle').addEventListener('click', openSidebar);
overlayEl.addEventListener('click', closeSidebar);

/* ═══════════════════════════════════════════════════════════════
   DATE DISPLAY
═══════════════════════════════════════════════════════════════ */

function updateDateDisplay() {
  const el = document.getElementById('sidebar-date');
  const now = new Date();
  if (el) el.textContent = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

  const footerYear = document.getElementById('footer-year');
  if (footerYear) footerYear.textContent = now.getFullYear();
}

/* ═══════════════════════════════════════════════════════════════
   TRANSACTION MODAL
═══════════════════════════════════════════════════════════════ */

function openTxnModal(txn = null) {
  const form      = document.getElementById('txn-form');
  const titleEl   = document.getElementById('txn-modal-title');
  const submitBtn = document.getElementById('txn-submit-btn');

  form.reset();
  clearTxnErrors();

  // Populate category dropdown based on current type selection
  populateCategoryDropdown('income');

  if (txn) {
    titleEl.textContent = 'Edit Transaction';
    submitBtn.textContent = 'Update Transaction';
    document.getElementById('txn-id').value       = txn.id;
    document.getElementById('txn-title').value    = txn.title;
    document.getElementById('txn-amount').value   = txn.amount;
    document.getElementById('txn-type').value     = txn.type;
    populateCategoryDropdown(txn.type);
    document.getElementById('txn-category').value = txn.category;
    document.getElementById('txn-date').value     = txn.date;
    document.getElementById('txn-method').value   = txn.method;
    document.getElementById('txn-desc').value     = txn.desc || '';
  } else {
    titleEl.textContent = 'Add Transaction';
    submitBtn.textContent = 'Save Transaction';
    document.getElementById('txn-id').value  = '';
    document.getElementById('txn-date').value = new Date().toISOString().split('T')[0];
  }

  document.getElementById('txn-modal').classList.remove('hidden');
  document.getElementById('txn-title').focus();
}

function closeTxnModal() {
  document.getElementById('txn-modal').classList.add('hidden');
}

function populateCategoryDropdown(type) {
  const sel  = document.getElementById('txn-category');
  const cats = CATEGORIES[type] || [];
  sel.innerHTML = '<option value="">Select Category</option>';
  cats.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c; opt.textContent = c;
    sel.appendChild(opt);
  });
}

function populateFilterCategoryDropdown() {
  const sel = document.getElementById('filter-category');
  sel.innerHTML = '<option value="">All Categories</option>';
  const all = [...CATEGORIES.income, ...CATEGORIES.expense];
  all.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c; opt.textContent = c;
    sel.appendChild(opt);
  });
}

document.getElementById('txn-type').addEventListener('change', e => {
  populateCategoryDropdown(e.target.value);
});

document.getElementById('txn-modal-close').addEventListener('click', closeTxnModal);
document.getElementById('txn-cancel-btn').addEventListener('click', closeTxnModal);
document.getElementById('txn-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeTxnModal();
});

// Add Txn buttons
document.getElementById('add-txn-btn').addEventListener('click', () => openTxnModal());
document.getElementById('quick-add-txn-btn').addEventListener('click', () => openTxnModal());
document.getElementById('add-first-txn-btn')?.addEventListener('click', () => openTxnModal());

/* ── Transaction form validation & submission ───────────────── */

function clearTxnErrors() {
  ['txn-title','txn-amount','txn-type','txn-category','txn-date','txn-method'].forEach(id => {
    const el = document.getElementById(`err-${id}`);
    if (el) el.textContent = '';
  });
}

function validateTxnForm() {
  let valid = true;
  clearTxnErrors();

  const title  = document.getElementById('txn-title').value.trim();
  const amount = parseFloat(document.getElementById('txn-amount').value);
  const type   = document.getElementById('txn-type').value;
  const cat    = document.getElementById('txn-category').value;
  const date   = document.getElementById('txn-date').value;
  const method = document.getElementById('txn-method').value;

  if (!title) {
    document.getElementById('err-txn-title').textContent = 'Title is required.';
    valid = false;
  }
  if (!amount || amount <= 0) {
    document.getElementById('err-txn-amount').textContent = 'Amount must be greater than 0.';
    valid = false;
  }
  if (!type) {
    document.getElementById('err-txn-type').textContent = 'Please select a type.';
    valid = false;
  }
  if (!cat) {
    document.getElementById('err-txn-category').textContent = 'Please select a category.';
    valid = false;
  }
  if (!date) {
    document.getElementById('err-txn-date').textContent = 'Date is required.';
    valid = false;
  }
  if (!method) {
    document.getElementById('err-txn-method').textContent = 'Please select a payment method.';
    valid = false;
  }
  return valid;
}

document.getElementById('txn-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!validateTxnForm()) return;

  const id     = document.getElementById('txn-id').value;
  const data   = {
    title:    document.getElementById('txn-title').value.trim(),
    amount:   parseFloat(document.getElementById('txn-amount').value),
    type:     document.getElementById('txn-type').value,
    category: document.getElementById('txn-category').value,
    date:     document.getElementById('txn-date').value,
    method:   document.getElementById('txn-method').value,
    desc:     document.getElementById('txn-desc').value.trim()
  };

  try {
    if (id) {
      await window.FinTrackAPI.updateTransaction(id, data);
    } else {
      await window.FinTrackAPI.createTransaction(data);
    }
    await refreshAppData();
    closeTxnModal();
    showToast(id ? 'Transaction updated successfully!' : 'Transaction added successfully!', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

/* ═══════════════════════════════════════════════════════════════
   DELETE TRANSACTION
═══════════════════════════════════════════════════════════════ */

function deleteTransaction(id) {
  const txn = state.transactions.find(t => t.id === id);
  if (!txn) return;
  showConfirm(
    'Delete Transaction',
    `Are you sure you want to delete "${txn.title}"? This cannot be undone.`,
    async () => {
      try {
        await window.FinTrackAPI.deleteTransaction(id);
        await refreshAppData();
        showToast('Transaction deleted.', 'info');
      } catch (error) {
        showToast(error.message, 'error');
      }
    }
  );
}

/* ═══════════════════════════════════════════════════════════════
   RENDER DASHBOARD
═══════════════════════════════════════════════════════════════ */

function renderDashboard() {
  const totals = computeTotals(state.transactions);

  document.getElementById('total-balance').textContent = formatINR(totals.balance);
  document.getElementById('total-income').textContent  = formatINR(totals.income);
  document.getElementById('total-expense').textContent = formatINR(totals.expense);
  document.getElementById('savings-rate').textContent  = totals.savingsRate.toFixed(1) + '%';

  renderMonthlyChart();
  renderCategoryChart();
  renderRecentTransactions();
  renderMonthlySummary();
}

/* ── Recent Transactions ─────────────────────────────────────── */
function renderRecentTransactions() {
  const container = document.getElementById('recent-txns-list');
  const recent = state.transactions.slice(0, 7);

  if (recent.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding:30px 10px;">
        <i class="ri-inbox-line"></i>
        <p>No transactions yet. Add one!</p>
      </div>`;
    return;
  }

  container.innerHTML = recent.map(t => `
    <div class="recent-txn-item">
      <div class="txn-cat-icon ${CAT_ICON_CLASS[t.category] || 'cat-other-exp'}">
        <i class="${CAT_ICONS[t.category] || 'ri-coins-line'}"></i>
      </div>
      <div class="txn-info">
        <div class="txn-title">${escapeHtml(t.title)}</div>
        <div class="txn-meta">${t.category} · ${formatDate(t.date)}</div>
      </div>
      <div class="txn-amount ${t.type}">
        ${t.type === 'income' ? '+' : '-'}${formatINR(t.amount)}
      </div>
    </div>
  `).join('');
}

/* ── Monthly Summary ─────────────────────────────────────────── */
function renderMonthlySummary() {
  const ym     = currentYearMonth();
  const txns   = txnsByMonth(ym);
  const totals = computeTotals(txns);

  document.getElementById('summary-month-label').textContent = monthLabel(ym);

  const container = document.getElementById('monthly-summary-content');
  container.innerHTML = `
    <div class="summary-row">
      <span class="summary-row-label">Income This Month</span>
      <span class="summary-row-value positive">${formatINR(totals.income)}</span>
    </div>
    <div class="summary-row">
      <span class="summary-row-label">Expenses This Month</span>
      <span class="summary-row-value negative">${formatINR(totals.expense)}</span>
    </div>
    <div class="summary-row">
      <span class="summary-row-label">Net Savings</span>
      <span class="summary-row-value ${totals.balance >= 0 ? 'positive' : 'negative'}">${formatINR(totals.balance)}</span>
    </div>
    <div class="summary-row">
      <span class="summary-row-label">Savings Rate</span>
      <span class="summary-row-value ${totals.savingsRate >= 0 ? 'positive' : 'negative'}">${totals.savingsRate.toFixed(1)}%</span>
    </div>
    <div class="summary-row">
      <span class="summary-row-label">Total Transactions</span>
      <span class="summary-row-value">${txns.length}</span>
    </div>
  `;
}

/* ═══════════════════════════════════════════════════════════════
   CHARTS
═══════════════════════════════════════════════════════════════ */

function getChartTextColor() {
  return state.theme === 'dark' ? '#94a3b8' : '#64748b';
}
function getChartGridColor() {
  return state.theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
}

function renderMonthlyChart() {
  const ctx = document.getElementById('monthly-chart');
  if (!ctx) return;

  const months = last6Months();
  const labels = months.map(ym => {
    const [y, m] = ym.split('-');
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
  });

  const trend = state.summary && state.summary.trend;
  const incomeData = months.map((ym, index) => {
    const item = trend && trend.find(entry => entry.month === ym);
    return item ? item.income : computeTotals(txnsByMonth(ym)).income;
  });
  const expenseData = months.map(ym => {
    const item = trend && trend.find(entry => entry.month === ym);
    return item ? item.expense : computeTotals(txnsByMonth(ym)).expense;
  });

  const textColor = getChartTextColor();
  const gridColor = getChartGridColor();

  if (monthlyChart) monthlyChart.destroy();

  monthlyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incomeData,
          backgroundColor: 'rgba(34, 197, 94, 0.8)',
          borderColor: '#22c55e',
          borderWidth: 1,
          borderRadius: 6,
          borderSkipped: false
        },
        {
          label: 'Expenses',
          data: expenseData,
          backgroundColor: 'rgba(239, 68, 68, 0.8)',
          borderColor: '#ef4444',
          borderWidth: 1,
          borderRadius: 6,
          borderSkipped: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: textColor, font: { family: 'Inter', size: 12 } } },
        tooltip: {
          callbacks: { label: ctx => ` ${ctx.dataset.label}: ${formatINR(ctx.raw)}` }
        }
      },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor } },
        y: {
          ticks: {
            color: textColor,
            callback: v => '₹' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v)
          },
          grid: { color: gridColor }
        }
      }
    }
  });
}

function renderCategoryChart() {
  const ctx   = document.getElementById('category-chart');
  const empty = document.getElementById('doughnut-empty');
  if (!ctx) return;

  const catMap = expensesByCategory(state.transactions);
  const keys   = Object.keys(catMap);

  if (keys.length === 0) {
    ctx.style.display = 'none';
    if (empty) empty.classList.remove('hidden');
    if (categoryChart) { categoryChart.destroy(); categoryChart = null; }
    return;
  }

  ctx.style.display = '';
  if (empty) empty.classList.add('hidden');

  if (categoryChart) categoryChart.destroy();

  categoryChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: keys,
      datasets: [{
        data: keys.map(k => catMap[k]),
        backgroundColor: keys.map(k => CAT_COLORS[k] || '#94a3b8'),
        borderWidth: 2,
        borderColor: state.theme === 'dark' ? '#111827' : '#ffffff',
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: getChartTextColor(),
            font: { family: 'Inter', size: 11 },
            boxWidth: 12,
            padding: 10
          }
        },
        tooltip: {
          callbacks: { label: ctx => ` ${ctx.label}: ${formatINR(ctx.raw)}` }
        }
      }
    }
  });
}

function updateAllCharts() {
  renderMonthlyChart();
  renderCategoryChart();
  if (document.getElementById('section-reports').classList.contains('active')) {
    renderReports();
  }
}

/* ═══════════════════════════════════════════════════════════════
   RENDER TRANSACTIONS PAGE
═══════════════════════════════════════════════════════════════ */

function getFilteredTransactions() {
  const search  = (document.getElementById('search-txn')?.value || '').toLowerCase().trim();
  const type    = document.getElementById('filter-type')?.value || '';
  const cat     = document.getElementById('filter-category')?.value || '';
  const sortVal = document.getElementById('sort-txn')?.value || 'date-desc';

  let txns = [...state.transactions];

  if (search) {
    txns = txns.filter(t =>
      t.title.toLowerCase().includes(search) ||
      t.category.toLowerCase().includes(search) ||
      (t.desc || '').toLowerCase().includes(search)
    );
  }
  if (type) txns = txns.filter(t => t.type === type);
  if (cat)  txns = txns.filter(t => t.category === cat);

  txns.sort((a, b) => {
    switch (sortVal) {
      case 'date-asc':    return new Date(a.date) - new Date(b.date);
      case 'date-desc':   return new Date(b.date) - new Date(a.date);
      case 'amount-asc':  return a.amount - b.amount;
      case 'amount-desc': return b.amount - a.amount;
      default:            return new Date(b.date) - new Date(a.date);
    }
  });

  return txns;
}

function renderTransactions() {
  const txns  = getFilteredTransactions();
  const tbody = document.getElementById('txn-tbody');
  const empty = document.getElementById('txn-empty-state');
  const countLabel = document.getElementById('txn-count-label');

  if (countLabel) countLabel.textContent = `Showing ${txns.length} transaction${txns.length !== 1 ? 's' : ''}`;

  if (txns.length === 0) {
    tbody.innerHTML = '';
    empty?.classList.remove('hidden');
    return;
  }

  empty?.classList.add('hidden');

  tbody.innerHTML = txns.map(t => `
    <tr data-id="${t.id}">
      <td>
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="txn-cat-icon ${CAT_ICON_CLASS[t.category] || 'cat-other-exp'}" style="width:30px;height:30px;min-width:30px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:0.85rem;">
            <i class="${CAT_ICONS[t.category] || 'ri-coins-line'}"></i>
          </span>
          <div>
            <div style="font-weight:600;">${escapeHtml(t.title)}</div>
            ${t.desc ? `<div style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(t.desc.substring(0, 50))}${t.desc.length > 50 ? '…' : ''}</div>` : ''}
          </div>
        </div>
      </td>
      <td><span class="type-badge ${t.type}">${t.type === 'income' ? '↑ Income' : '↓ Expense'}</span></td>
      <td>${escapeHtml(t.category)}</td>
      <td class="amount-cell ${t.type}">${t.type === 'income' ? '+' : '-'}${formatINR(t.amount)}</td>
      <td>${formatDate(t.date)}</td>
      <td>${escapeHtml(t.method)}</td>
      <td>
        <div class="action-btns">
          <button class="btn-icon edit-txn-btn" data-id="${t.id}" title="Edit transaction" aria-label="Edit ${escapeHtml(t.title)}">
            <i class="ri-pencil-line"></i>
          </button>
          <button class="btn-icon btn-delete delete-txn-btn" data-id="${t.id}" title="Delete transaction" aria-label="Delete ${escapeHtml(t.title)}">
            <i class="ri-delete-bin-line"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  // Attach events
  tbody.querySelectorAll('.edit-txn-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const txn = state.transactions.find(t => t.id === btn.dataset.id);
      if (txn) openTxnModal(txn);
    });
  });
  tbody.querySelectorAll('.delete-txn-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteTransaction(btn.dataset.id));
  });
}

// Filters
['search-txn','filter-type','filter-category','sort-txn'].forEach(id => {
  document.getElementById(id)?.addEventListener('input', renderTransactions);
  document.getElementById(id)?.addEventListener('change', renderTransactions);
});

document.getElementById('clear-filters-btn').addEventListener('click', () => {
  document.getElementById('search-txn').value      = '';
  document.getElementById('filter-type').value     = '';
  document.getElementById('filter-category').value = '';
  document.getElementById('sort-txn').value        = 'date-desc';
  renderTransactions();
});

/* ═══════════════════════════════════════════════════════════════
   CSV EXPORT
═══════════════════════════════════════════════════════════════ */

document.getElementById('export-csv-btn').addEventListener('click', () => {
  const txns = getFilteredTransactions();
  if (txns.length === 0) {
    showToast('No transactions to export.', 'warning');
    return;
  }

  const header = ['ID','Title','Type','Category','Amount','Date','Payment Method','Description'];
  const rows = txns.map(t => [
    t.id,
    `"${(t.title || '').replace(/"/g, '""')}"`,
    t.type,
    t.category,
    t.amount,
    t.date,
    t.method,
    `"${(t.desc || '').replace(/"/g, '""')}"`
  ].join(','));

  const csv  = [header.join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = `FinTrack_Transactions_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Transactions exported as CSV!', 'success');
});

/* ═══════════════════════════════════════════════════════════════
   BUDGET SECTION
═══════════════════════════════════════════════════════════════ */

// Set default month
document.addEventListener('DOMContentLoaded', () => {
  const bmSel = document.getElementById('budget-filter-month');
  if (bmSel) bmSel.value = currentYearMonth();
});

document.getElementById('budget-filter-month').addEventListener('change', async e => {
  try {
    await reloadBudgets(e.target.value);
  } catch (error) {
    showToast(error.message, 'error');
  }
});

function openBudgetModal(budget = null) {
  const form = document.getElementById('budget-form');
  form.reset();
  clearBudgetErrors();

  const titleEl = document.getElementById('budget-modal-title');

  if (budget) {
    titleEl.textContent = 'Edit Budget';
    document.getElementById('budget-id').value       = budget.id;
    document.getElementById('budget-category').value = budget.category;
    document.getElementById('budget-amount').value   = budget.amount;
    document.getElementById('budget-month').value    = budget.month;
  } else {
    titleEl.textContent = 'Set Budget';
    document.getElementById('budget-id').value    = '';
    document.getElementById('budget-month').value = currentYearMonth();
  }

  document.getElementById('budget-modal').classList.remove('hidden');
}

function closeBudgetModal() {
  document.getElementById('budget-modal').classList.add('hidden');
}

function clearBudgetErrors() {
  ['budget-category','budget-amount','budget-month'].forEach(id => {
    const el = document.getElementById(`err-${id}`);
    if (el) el.textContent = '';
  });
}

function validateBudgetForm() {
  let valid = true;
  clearBudgetErrors();
  const cat   = document.getElementById('budget-category').value;
  const amt   = parseFloat(document.getElementById('budget-amount').value);
  const month = document.getElementById('budget-month').value;

  if (!cat) {
    document.getElementById('err-budget-category').textContent = 'Please select a category.';
    valid = false;
  }
  if (!amt || amt <= 0) {
    document.getElementById('err-budget-amount').textContent = 'Amount must be greater than 0.';
    valid = false;
  }
  if (!month) {
    document.getElementById('err-budget-month').textContent = 'Please select a month.';
    valid = false;
  }
  return valid;
}

document.getElementById('add-budget-btn').addEventListener('click', () => openBudgetModal());
document.getElementById('add-first-budget-btn')?.addEventListener('click', () => openBudgetModal());
document.getElementById('budget-modal-close').addEventListener('click', closeBudgetModal);
document.getElementById('budget-cancel-btn').addEventListener('click', closeBudgetModal);
document.getElementById('budget-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeBudgetModal();
});

document.getElementById('budget-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!validateBudgetForm()) return;

  const id    = document.getElementById('budget-id').value;
  const data  = {
    category: document.getElementById('budget-category').value,
    amount:   parseFloat(document.getElementById('budget-amount').value),
    month:    document.getElementById('budget-month').value
  };

  try {
    if (id) {
      await window.FinTrackAPI.updateBudget(id, data);
    } else {
      await window.FinTrackAPI.createBudget(data);
    }
    await refreshAppData();
    closeBudgetModal();
    showToast(id ? 'Budget updated!' : 'Budget set successfully!', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

function renderBudget() {
  const month = document.getElementById('budget-filter-month').value || currentYearMonth();
  const budgets = state.budgets.filter(b => b.month === month);
  const list    = document.getElementById('budget-list');
  const empty   = document.getElementById('budget-empty-state');

  if (budgets.length === 0) {
    list.innerHTML = '';
    empty?.classList.remove('hidden');
    return;
  }

  empty?.classList.add('hidden');

  list.innerHTML = budgets.map(b => {
    const spent   = Number(b.spent) || 0;
    const pct     = Math.min(Number(b.percentUsed) || 0, 100);
    const remaining = Number(b.remaining);
    const over    = spent > b.amount;
    const warning = !over && pct >= 80;

    let statusClass = '';
    let badgeClass = 'badge-ok'; let badgeText = '✓ On Track';
    if (over) {
      statusClass = 'danger-status';
      badgeClass = 'badge-danger'; badgeText = '⚠ Exceeded!';
    } else if (warning) {
      statusClass = 'warning-status';
      badgeClass = 'badge-warning'; badgeText = '⚠ Near Limit';
    }

    const fillClass = over ? 'danger' : warning ? 'warning' : '';

    return `
      <div class="budget-item ${statusClass}" data-id="${b.id}">
        <div class="budget-item-header">
          <div class="budget-item-title">
            <span class="budget-cat-dot" style="background:${CAT_COLORS[b.category] || '#94a3b8'};"></span>
            ${escapeHtml(b.category === 'Total' ? 'Total Monthly Budget' : b.category)}
            <span class="budget-status-badge ${badgeClass}">${badgeText}</span>
          </div>
          <div class="budget-item-actions">
            <button class="btn-icon edit-budget-btn" data-id="${b.id}" title="Edit budget"><i class="ri-pencil-line"></i></button>
            <button class="btn-icon btn-delete delete-budget-btn" data-id="${b.id}" title="Delete budget"><i class="ri-delete-bin-line"></i></button>
          </div>
        </div>
        <div class="budget-stats">
          <div class="budget-stat">
            <span class="budget-stat-label">Budget</span>
            <span class="budget-stat-value">${formatINR(b.amount)}</span>
          </div>
          <div class="budget-stat">
            <span class="budget-stat-label">Spent</span>
            <span class="budget-stat-value ${over ? 'over' : ''}">${formatINR(spent)}</span>
          </div>
          <div class="budget-stat">
            <span class="budget-stat-label">${over ? 'Over By' : 'Remaining'}</span>
            <span class="budget-stat-value ${over ? 'over' : ''}">${over ? formatINR(spent - b.amount) : formatINR(remaining)}</span>
          </div>
        </div>
        <div class="progress-bar-wrap">
          <div class="progress-bar-fill ${fillClass}" style="width:${pct.toFixed(1)}%;"></div>
        </div>
        <span class="progress-pct">${pct.toFixed(1)}% used</span>
      </div>
    `;
  }).join('');

  // Events
  list.querySelectorAll('.edit-budget-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const b = state.budgets.find(x => x.id === btn.dataset.id);
      if (b) openBudgetModal(b);
    });
  });
  list.querySelectorAll('.delete-budget-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const b = state.budgets.find(x => x.id === btn.dataset.id);
      if (!b) return;
      showConfirm('Delete Budget', `Delete the ${b.category} budget for ${monthLabel(b.month)}?`, async () => {
        try {
          await window.FinTrackAPI.deleteBudget(b.id);
          await refreshAppData();
          showToast('Budget deleted.', 'info');
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    });
  });
}

/* ═══════════════════════════════════════════════════════════════
   SAVINGS GOALS
═══════════════════════════════════════════════════════════════ */

function openGoalModal(goal = null) {
  const form = document.getElementById('goal-form');
  form.reset();
  clearGoalErrors();

  document.getElementById('goal-modal-title').textContent = goal ? 'Edit Goal' : 'Add Savings Goal';
  document.getElementById('goal-submit-btn').textContent  = goal ? 'Update Goal' : 'Save Goal';

  if (goal) {
    document.getElementById('goal-id').value     = goal.id;
    document.getElementById('goal-name').value   = goal.name;
    document.getElementById('goal-target').value = goal.target;
    document.getElementById('goal-saved').value  = goal.saved;
    document.getElementById('goal-date').value   = goal.date;
  } else {
    document.getElementById('goal-id').value = '';
  }

  document.getElementById('goal-modal').classList.remove('hidden');
}

function closeGoalModal() {
  document.getElementById('goal-modal').classList.add('hidden');
}

function clearGoalErrors() {
  ['goal-name','goal-target','goal-date'].forEach(id => {
    const el = document.getElementById(`err-${id}`);
    if (el) el.textContent = '';
  });
}

function validateGoalForm() {
  let valid = true;
  clearGoalErrors();
  const name   = document.getElementById('goal-name').value.trim();
  const target = parseFloat(document.getElementById('goal-target').value);
  const saved  = parseFloat(document.getElementById('goal-saved').value) || 0;
  const date   = document.getElementById('goal-date').value;

  if (!name) {
    document.getElementById('err-goal-name').textContent = 'Goal name is required.';
    valid = false;
  }
  if (!target || target <= 0) {
    document.getElementById('err-goal-target').textContent = 'Target amount must be greater than 0.';
    valid = false;
  }
  if (saved < 0 || (target > 0 && saved > target)) {
    document.getElementById('err-goal-target').textContent = 'Saved amount cannot exceed the target.';
    valid = false;
  }
  if (!date) {
    document.getElementById('err-goal-date').textContent = 'Target date is required.';
    valid = false;
  }
  return valid;
}

document.getElementById('add-goal-btn').addEventListener('click', () => openGoalModal());
document.getElementById('add-first-goal-btn')?.addEventListener('click', () => openGoalModal());
document.getElementById('goal-modal-close').addEventListener('click', closeGoalModal);
document.getElementById('goal-cancel-btn').addEventListener('click', closeGoalModal);
document.getElementById('goal-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeGoalModal();
});

document.getElementById('goal-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!validateGoalForm()) return;

  const id = document.getElementById('goal-id').value;
  const data = {
    name:   document.getElementById('goal-name').value.trim(),
    target: parseFloat(document.getElementById('goal-target').value),
    saved:  parseFloat(document.getElementById('goal-saved').value) || 0,
    date:   document.getElementById('goal-date').value
  };

  try {
    if (id) {
      await window.FinTrackAPI.updateGoal(id, data);
    } else {
      await window.FinTrackAPI.createGoal(data);
    }
    await refreshAppData();
    closeGoalModal();
    showToast(id ? 'Goal updated!' : 'Savings goal added!', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

// Add Money Modal
function openAddMoneyModal(goalId) {
  const goal = state.goals.find(g => g.id === goalId);
  if (!goal) return;

  document.getElementById('add-money-goal-id').value     = goalId;
  document.getElementById('add-money-goal-name').textContent = `Adding money to: ${goal.name}`;
  document.getElementById('add-money-amount').value      = '';
  document.getElementById('err-add-money').textContent   = '';
  document.getElementById('add-money-modal').classList.remove('hidden');
  document.getElementById('add-money-amount').focus();
}

function closeAddMoneyModal() {
  document.getElementById('add-money-modal').classList.add('hidden');
}

document.getElementById('add-money-close').addEventListener('click', closeAddMoneyModal);
document.getElementById('add-money-cancel-btn').addEventListener('click', closeAddMoneyModal);
document.getElementById('add-money-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeAddMoneyModal();
});

document.getElementById('add-money-form').addEventListener('submit', async e => {
  e.preventDefault();
  const goalId = document.getElementById('add-money-goal-id').value;
  const amount = parseFloat(document.getElementById('add-money-amount').value);

  if (!amount || amount <= 0) {
    document.getElementById('err-add-money').textContent = 'Please enter a valid amount.';
    return;
  }

  const goal = state.goals.find(item => item.id === goalId);
  if (!goal) return;
  try {
    const updated = await window.FinTrackAPI.depositToGoal(goalId, amount);
    await refreshAppData();
    closeAddMoneyModal();
    if (updated.saved >= updated.target) {
      showToast(`Goal "${updated.name}" completed!`, 'success', 5000);
    } else {
      showToast(`Added ${formatINR(amount)} to "${updated.name}"!`, 'success');
    }
  } catch (error) {
    showToast(error.message, 'error');
  }
});

function renderGoals() {
  const container = document.getElementById('goals-list');
  const empty     = document.getElementById('goals-empty-state');

  if (state.goals.length === 0) {
    container.innerHTML = '';
    empty?.classList.remove('hidden');
    return;
  }

  empty?.classList.add('hidden');

  container.innerHTML = state.goals.map(g => {
    const pct       = Math.min((g.saved / g.target) * 100, 100);
    const remaining = Math.max(g.target - g.saved, 0);
    const done      = g.saved >= g.target;
    const daysLeft  = Math.ceil((new Date(g.date) - new Date()) / 86400000);

    return `
      <div class="goal-card ${done ? 'completed' : ''}" data-id="${g.id}">
        <div class="goal-card-header">
          <span class="goal-name">${escapeHtml(g.name)}</span>
          <div class="goal-actions">
            ${!done ? `<button class="btn-icon add-money-btn" data-id="${g.id}" title="Add money"><i class="ri-add-circle-line"></i></button>` : ''}
            <button class="btn-icon edit-goal-btn" data-id="${g.id}" title="Edit goal"><i class="ri-pencil-line"></i></button>
            <button class="btn-icon btn-delete delete-goal-btn" data-id="${g.id}" title="Delete goal"><i class="ri-delete-bin-line"></i></button>
          </div>
        </div>
        <div class="goal-amounts">
          <span class="goal-current">${formatINR(g.saved)}</span>
          <span class="goal-of">saved of ${formatINR(g.target)}</span>
          ${!done ? `<span class="goal-remaining">${formatINR(remaining)} remaining</span>` : ''}
        </div>
        <div class="goal-progress-wrap">
          <div class="goal-progress-fill ${done ? 'full' : ''}" style="width:${pct.toFixed(1)}%;"></div>
        </div>
        <div class="goal-meta">
          <span>${pct.toFixed(1)}% complete</span>
          <span>${done ? '🎯 Completed!' : `${daysLeft > 0 ? daysLeft + ' days left' : 'Overdue'} · ${formatDate(g.date)}`}</span>
        </div>
        ${done ? '<div class="goal-completed-badge"><i class="ri-trophy-fill"></i> Goal Achieved!</div>' : ''}
      </div>
    `;
  }).join('');

  container.querySelectorAll('.add-money-btn').forEach(btn => {
    btn.addEventListener('click', () => openAddMoneyModal(btn.dataset.id));
  });
  container.querySelectorAll('.edit-goal-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const g = state.goals.find(x => x.id === btn.dataset.id);
      if (g) openGoalModal(g);
    });
  });
  container.querySelectorAll('.delete-goal-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const g = state.goals.find(x => x.id === btn.dataset.id);
      if (!g) return;
      showConfirm('Delete Goal', `Delete the savings goal "${g.name}"?`, async () => {
        try {
          await window.FinTrackAPI.deleteGoal(g.id);
          await refreshAppData();
          showToast('Goal deleted.', 'info');
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    });
  });
}

/* ═══════════════════════════════════════════════════════════════
   EMI CALCULATOR
═══════════════════════════════════════════════════════════════ */

function clearEmiErrors() {
  ['emi-principal','emi-rate','emi-tenure'].forEach(id => {
    const el = document.getElementById(`err-${id}`);
    if (el) el.textContent = '';
  });
}

document.getElementById('emi-form').addEventListener('submit', e => {
  e.preventDefault();
  clearEmiErrors();
  let valid = true;

  const P = parseFloat(document.getElementById('emi-principal').value);
  const r = parseFloat(document.getElementById('emi-rate').value);
  const tYears = parseFloat(document.getElementById('emi-tenure').value);

  if (!P || P <= 0) {
    document.getElementById('err-emi-principal').textContent = 'Enter a valid loan amount.';
    valid = false;
  }
  if (isNaN(r) || r < 0) {
    document.getElementById('err-emi-rate').textContent = 'Enter a valid interest rate (0 or more).';
    valid = false;
  }
  if (!tYears || tYears < 1) {
    document.getElementById('err-emi-tenure').textContent = 'Tenure must be at least 1 year.';
    valid = false;
  }
  if (!valid) return;

  const N = tYears * 12; // total months

  let emi, totalPayment, totalInterest;

  if (r === 0) {
    emi = P / N;
    totalPayment = P;
    totalInterest = 0;
  } else {
    const R = r / 12 / 100; // monthly rate
    emi = P * R * Math.pow(1 + R, N) / (Math.pow(1 + R, N) - 1);
    totalPayment = emi * N;
    totalInterest = totalPayment - P;
  }

  document.getElementById('emi-monthly').textContent  = formatINR(emi.toFixed(2));
  document.getElementById('emi-interest').textContent = formatINR(totalInterest.toFixed(2));
  document.getElementById('emi-total').textContent    = formatINR(totalPayment.toFixed(2));

  document.getElementById('emi-results').classList.remove('hidden');

  // Chart
  const ctx = document.getElementById('emi-chart');
  if (emiChart) emiChart.destroy();
  emiChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Principal', 'Interest'],
      datasets: [{
        data: [P.toFixed(2), totalInterest.toFixed(2)],
        backgroundColor: ['#3b82f6', '#f59e0b'],
        borderColor: state.theme === 'dark' ? '#111827' : '#ffffff',
        borderWidth: 2,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: getChartTextColor(), font: { family: 'Inter', size: 12 } }
        },
        tooltip: {
          callbacks: { label: ctx => ` ${ctx.label}: ${formatINR(parseFloat(ctx.raw))}` }
        }
      }
    }
  });
});

document.getElementById('emi-reset-btn').addEventListener('click', () => {
  document.getElementById('emi-form').reset();
  clearEmiErrors();
  document.getElementById('emi-results').classList.add('hidden');
  if (emiChart) { emiChart.destroy(); emiChart = null; }
});

/* ═══════════════════════════════════════════════════════════════
   COMPOUND INTEREST CALCULATOR
═══════════════════════════════════════════════════════════════ */

function clearCiErrors() {
  ['ci-principal','ci-rate','ci-years'].forEach(id => {
    const el = document.getElementById(`err-${id}`);
    if (el) el.textContent = '';
  });
}

document.getElementById('compound-form').addEventListener('submit', e => {
  e.preventDefault();
  clearCiErrors();
  let valid = true;

  const P = parseFloat(document.getElementById('ci-principal').value);
  const r = parseFloat(document.getElementById('ci-rate').value);
  const t = parseFloat(document.getElementById('ci-years').value);
  const n = parseFloat(document.getElementById('ci-frequency').value);

  if (!P || P <= 0) {
    document.getElementById('err-ci-principal').textContent = 'Enter a valid investment amount.';
    valid = false;
  }
  if (!r || r <= 0) {
    document.getElementById('err-ci-rate').textContent = 'Enter a valid interest rate.';
    valid = false;
  }
  if (!t || t < 1) {
    document.getElementById('err-ci-years').textContent = 'Duration must be at least 1 year.';
    valid = false;
  }
  if (!valid) return;

  // A = P * (1 + r/n)^(n*t)
  const A = P * Math.pow(1 + (r / 100) / n, n * t);
  const interest = A - P;

  document.getElementById('ci-initial').textContent  = formatINR(P.toFixed(2));
  document.getElementById('ci-interest').textContent = formatINR(interest.toFixed(2));
  document.getElementById('ci-final').textContent    = formatINR(A.toFixed(2));

  document.getElementById('ci-results').classList.remove('hidden');

  // Chart
  const ctx = document.getElementById('ci-chart');
  if (ciChart) ciChart.destroy();
  ciChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Initial Investment', 'Interest Earned'],
      datasets: [{
        data: [P.toFixed(2), interest.toFixed(2)],
        backgroundColor: ['#6366f1', '#10b981'],
        borderColor: state.theme === 'dark' ? '#111827' : '#ffffff',
        borderWidth: 2,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: getChartTextColor(), font: { family: 'Inter', size: 12 } }
        },
        tooltip: {
          callbacks: { label: ctx => ` ${ctx.label}: ${formatINR(parseFloat(ctx.raw))}` }
        }
      }
    }
  });
});

document.getElementById('ci-reset-btn').addEventListener('click', () => {
  document.getElementById('compound-form').reset();
  clearCiErrors();
  document.getElementById('ci-results').classList.add('hidden');
  if (ciChart) { ciChart.destroy(); ciChart = null; }
});

/* ═══════════════════════════════════════════════════════════════
   REPORTS & ANALYTICS
═══════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
  const sel = document.getElementById('report-month-selector');
  if (sel) sel.value = currentYearMonth();
});

document.getElementById('report-month-selector').addEventListener('change', async e => {
  try {
    state.reportSummary = await window.FinTrackAPI.getSummary(e.target.value);
    renderReports(state.reportSummary);
  } catch (error) {
    showToast(error.message, 'error');
  }
});

function renderReports(summary = state.reportSummary || state.summary) {
  if (!summary) return;
  const totals = summary.totals;
  const categories = summary.categoryBreakdown || [];

  document.getElementById('report-income').textContent = formatINR(totals.income);
  document.getElementById('report-expense').textContent = formatINR(totals.expense);
  document.getElementById('report-savings').textContent = formatINR(totals.balance);
  document.getElementById('report-rate').textContent = `${Number(totals.savingsRate).toFixed(1)}%`;

  const trend = summary.trend || [];
  const labels = trend.map(item => {
    const [year, month] = item.month.split('-');
    return new Date(year, month - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
  });
  const trendCtx = document.getElementById('report-trend-chart');
  if (trendCtx) {
    if (reportTrendChart) reportTrendChart.destroy();
    reportTrendChart = new Chart(trendCtx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Income', data: trend.map(item => item.income), borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,0.1)', tension: 0.4, fill: true, pointBackgroundColor: '#22c55e', pointRadius: 5 },
          { label: 'Expenses', data: trend.map(item => item.expense), borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.1)', tension: 0.4, fill: true, pointBackgroundColor: '#ef4444', pointRadius: 5 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: getChartTextColor(), font: { family: 'Inter', size: 12 } } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${formatINR(ctx.raw)}` } }
        },
        scales: {
          x: { ticks: { color: getChartTextColor() }, grid: { color: getChartGridColor() } },
          y: { ticks: { color: getChartTextColor(), callback: value => `₹${value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}` }, grid: { color: getChartGridColor() } }
        }
      }
    });
  }

  const catCtx = document.getElementById('report-cat-chart');
  const catEmpty = document.getElementById('report-doughnut-empty');
  if (!categories.length) {
    if (catCtx) catCtx.style.display = 'none';
    catEmpty?.classList.remove('hidden');
    if (reportCatChart) { reportCatChart.destroy(); reportCatChart = null; }
  } else {
    if (catCtx) catCtx.style.display = '';
    catEmpty?.classList.add('hidden');
    if (reportCatChart) reportCatChart.destroy();
    reportCatChart = new Chart(catCtx, {
      type: 'doughnut',
      data: {
        labels: categories.map(item => item.category),
        datasets: [{
          data: categories.map(item => item.amount),
          backgroundColor: categories.map(item => CAT_COLORS[item.category] || '#94a3b8'),
          borderColor: state.theme === 'dark' ? '#111827' : '#ffffff',
          borderWidth: 2,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: { position: 'right', labels: { color: getChartTextColor(), font: { family: 'Inter', size: 11 }, boxWidth: 12, padding: 10 } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${formatINR(ctx.raw)}` } }
        }
      }
    });
  }

  const tbody = document.getElementById('cat-breakdown-tbody');
  const tableEmpty = document.getElementById('cat-breakdown-empty');
  if (!categories.length) {
    tbody.innerHTML = '';
    tableEmpty?.classList.remove('hidden');
    return;
  }
  tableEmpty?.classList.add('hidden');
  tbody.innerHTML = categories.map(item => {
    const category = escapeHtml(item.category);
    const color = CAT_COLORS[item.category] || '#94a3b8';
    const percent = Math.max(0, Math.min(Number(item.percent) || 0, 100)).toFixed(1);
    return `
      <tr>
        <td><div style="display:flex;align-items:center;gap:8px;"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0;"></span>${category}</div></td>
        <td>${Number(item.count) || 0}</td>
        <td class="amount-cell expense">${formatINR(item.amount)}</td>
        <td><div style="display:flex;align-items:center;gap:10px;"><div style="flex:1;height:6px;background:var(--border);border-radius:10px;overflow:hidden;min-width:60px;"><div style="height:100%;width:${percent}%;background:${color};border-radius:10px;"></div></div><span style="font-size:0.8rem;color:var(--text-secondary);min-width:40px;">${percent}%</span></div></td>
      </tr>
    `;
  }).join('');
}

/* ═══════════════════════════════════════════════════════════════
   RESET DEMO DATA
═══════════════════════════════════════════════════════════════ */

document.getElementById('reset-data-btn').addEventListener('click', () => {
  showConfirm(
    'Reset All Data',
    'This will permanently delete all your transactions, budgets, and goals, and restore the demo data. Are you sure?',
    async () => {
      try {
        await window.FinTrackAPI.reset();
        await refreshAppData();
        showToast('Demo data restored successfully!', 'info');
      } catch (error) {
        showToast(error.message, 'error');
      }
    }
  );
});

/* ═══════════════════════════════════════════════════════════════
   UTILITY: HTML ESCAPE
═══════════════════════════════════════════════════════════════ */

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ═══════════════════════════════════════════════════════════════
   RENDER ALL
═══════════════════════════════════════════════════════════════ */

function renderAll() {
  renderDashboard();
  renderTransactions();
  renderBudget();
  renderGoals();
  // Reports only if active
  if (document.getElementById('section-reports').classList.contains('active')) {
    renderReports();
  }
}

/* ═══════════════════════════════════════════════════════════════
   KEYBOARD ACCESSIBILITY
═══════════════════════════════════════════════════════════════ */

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeTxnModal();
    closeBudgetModal();
    closeGoalModal();
    closeAddMoneyModal();
    hideConfirm();
    closeSidebar();
  }
});

/* ═══════════════════════════════════════════════════════════════
   INITIALISE APPLICATION
═══════════════════════════════════════════════════════════════ */

async function init() {
  try {
    state.theme = localStorage.getItem(STORAGE_KEYS.theme) || 'light';
  } catch (error) {
    state.theme = 'light';
    console.warn('Could not read theme preference:', error);
  }
  applyTheme(state.theme);
  updateDateDisplay();
  populateFilterCategoryDropdown();

  // Set initial month selectors
  const bmSel = document.getElementById('budget-filter-month');
  if (bmSel) bmSel.value = currentYearMonth();
  const rSel = document.getElementById('report-month-selector');
  if (rSel) rSel.value = currentYearMonth();

  showToast('Connecting to FinTrack — free hosting may take up to a minute.', 'info', 6000);
  try {
    await reloadData(currentYearMonth());
    state.reportSummary = state.summary;
    renderAll();
    showToast('Welcome to FinTrack!', 'success', 3000);
  } catch (error) {
    showToast(error.message, 'error', 7000);
  }
}

// Wait for DOM + Chart.js to load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
