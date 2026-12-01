'use strict';

const API_TIMEOUT_MS = 120000;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(`${window.FINTRACK_API_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
    return payload;
  } catch (error) {
    if (error.name === 'AbortError' || error instanceof TypeError) {
      throw new Error('The server may be waking up (free hosting can take up to a minute). Please try again shortly.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function jsonOptions(method, body) {
  return { method, body: JSON.stringify(body) };
}

const API = {
  health: () => request('/health'),
  getTransactions: filters => {
    const query = new URLSearchParams();
    Object.entries(filters || {}).forEach(([key, value]) => { if (value) query.set(key, value); });
    const queryString = query.toString();
    return request(`/transactions${queryString ? `?${queryString}` : ''}`);
  },
  createTransaction: data => request('/transactions', jsonOptions('POST', data)),
  updateTransaction: (id, data) => request(`/transactions/${encodeURIComponent(id)}`, jsonOptions('PUT', data)),
  deleteTransaction: id => request(`/transactions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getBudgets: month => request(`/budgets${month ? `?month=${encodeURIComponent(month)}` : ''}`),
  createBudget: data => request('/budgets', jsonOptions('POST', data)),
  updateBudget: (id, data) => request(`/budgets/${encodeURIComponent(id)}`, jsonOptions('PUT', data)),
  deleteBudget: id => request(`/budgets/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getGoals: () => request('/goals'),
  createGoal: data => request('/goals', jsonOptions('POST', data)),
  updateGoal: (id, data) => request(`/goals/${encodeURIComponent(id)}`, jsonOptions('PUT', data)),
  deleteGoal: id => request(`/goals/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  depositToGoal: (id, amount) => request(`/goals/${encodeURIComponent(id)}/deposit`, jsonOptions('POST', { amount })),
  getSummary: month => request(`/summary?month=${encodeURIComponent(month)}`),
  reset: () => request('/reset', { method: 'POST' })
};

window.FinTrackAPI = API;
