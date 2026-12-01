'use strict';

const express = require('express');
const { randomUUID } = require('crypto');
const store = require('./store');
const { validateTransaction, validateBudget, validateGoal, validateAmount, isValidMonth, money } = require('./validate');

const router = express.Router();

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function getSummary(month) {
  if (!isValidMonth(month)) throw httpError(400, 'Month must be in YYYY-MM format.');
  const { transactions } = store.getData();
  const monthTransactions = transactions.filter(transaction => transaction.date.startsWith(month));
  const totalsFor = list => {
    const income = money(list.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0));
    const expense = money(list.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0));
    return {
      income,
      expense,
      balance: money(income - expense),
      savingsRate: income > 0 ? money(((income - expense) / income) * 100) : 0
    };
  };
  const currentTotals = totalsFor(monthTransactions);
  const [year, monthNumber] = month.split('-').map(Number);
  const trend = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(year, monthNumber - 1 - offset, 1);
    const trendMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    trend.push({ month: trendMonth, ...totalsFor(transactions.filter(t => t.date.startsWith(trendMonth))) });
  }
  const categories = new Map();
  monthTransactions.filter(t => t.type === 'expense').forEach(transaction => {
    const existing = categories.get(transaction.category) || { category: transaction.category, count: 0, amount: 0 };
    existing.count += 1;
    existing.amount = money(existing.amount + transaction.amount);
    categories.set(transaction.category, existing);
  });
  const categoryBreakdown = [...categories.values()]
    .map(item => ({ ...item, percent: currentTotals.expense > 0 ? money(item.amount / currentTotals.expense * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount);
  return { month, totals: currentTotals, trend, categoryBreakdown };
}

router.get('/health', (req, res) => res.json({ status: 'ok' }));

router.get('/transactions', (req, res) => {
  const { type = '', category = '', search = '', sort = 'date-desc' } = req.query;
  const allowedSorts = ['date-desc', 'date-asc', 'amount-desc', 'amount-asc'];
  if (!allowedSorts.includes(sort)) throw httpError(400, 'Sort must be date-desc, date-asc, amount-desc, or amount-asc.');
  let transactions = store.getData().transactions;
  if (type) transactions = transactions.filter(item => item.type === type);
  if (category) transactions = transactions.filter(item => item.category === category);
  if (search) {
    const query = String(search).toLowerCase();
    transactions = transactions.filter(item =>
      [item.title, item.category, item.desc].some(value => value.toLowerCase().includes(query)));
  }
  transactions.sort((a, b) => {
    if (sort === 'date-asc') return a.date.localeCompare(b.date);
    if (sort === 'amount-desc') return b.amount - a.amount;
    if (sort === 'amount-asc') return a.amount - b.amount;
    return b.date.localeCompare(a.date);
  });
  res.json(transactions);
});

router.post('/transactions', (req, res) => {
  const transaction = { id: randomUUID(), ...validateTransaction(req.body) };
  const data = store.getData();
  data.transactions.push(transaction);
  store.saveData(data);
  res.status(201).json(transaction);
});

router.put('/transactions/:id', (req, res) => {
  const data = store.getData();
  const index = data.transactions.findIndex(item => item.id === req.params.id);
  if (index < 0) throw httpError(404, 'Transaction not found.');
  data.transactions[index] = { id: req.params.id, ...validateTransaction(req.body) };
  store.saveData(data);
  res.json(data.transactions[index]);
});

router.delete('/transactions/:id', (req, res) => {
  const data = store.getData();
  const index = data.transactions.findIndex(item => item.id === req.params.id);
  if (index < 0) throw httpError(404, 'Transaction not found.');
  data.transactions.splice(index, 1);
  store.saveData(data);
  res.json({ message: 'Transaction deleted.' });
});

router.get('/budgets', (req, res) => {
  const month = req.query.month;
  if (month && !isValidMonth(month)) throw httpError(400, 'Month must be in YYYY-MM format.');
  const data = store.getData();
  const expenses = data.transactions.filter(item => item.type === 'expense');
  const budgets = data.budgets.filter(item => !month || item.month === month);
  res.json(budgets.map(budget => {
    const matching = expenses.filter(item => item.date.startsWith(budget.month) &&
      (budget.category === 'Total' || item.category === budget.category));
    const spent = money(matching.reduce((sum, item) => sum + item.amount, 0));
    return {
      ...budget,
      spent,
      remaining: money(budget.amount - spent),
      percentUsed: budget.amount > 0 ? money(spent / budget.amount * 100) : 0
    };
  }));
});

router.post('/budgets', (req, res) => {
  const budget = { id: randomUUID(), ...validateBudget(req.body) };
  const data = store.getData();
  if (data.budgets.some(item => item.category === budget.category && item.month === budget.month)) {
    throw httpError(409, 'A budget for this category and month already exists.');
  }
  data.budgets.push(budget);
  store.saveData(data);
  res.status(201).json(budget);
});

router.put('/budgets/:id', (req, res) => {
  const data = store.getData();
  const index = data.budgets.findIndex(item => item.id === req.params.id);
  if (index < 0) throw httpError(404, 'Budget not found.');
  const updated = { id: req.params.id, ...validateBudget(req.body) };
  if (data.budgets.some(item => item.id !== req.params.id && item.category === updated.category && item.month === updated.month)) {
    throw httpError(409, 'A budget for this category and month already exists.');
  }
  data.budgets[index] = updated;
  store.saveData(data);
  res.json(updated);
});

router.delete('/budgets/:id', (req, res) => {
  const data = store.getData();
  const index = data.budgets.findIndex(item => item.id === req.params.id);
  if (index < 0) throw httpError(404, 'Budget not found.');
  data.budgets.splice(index, 1);
  store.saveData(data);
  res.json({ message: 'Budget deleted.' });
});

router.get('/goals', (req, res) => res.json(store.getData().goals));

router.post('/goals', (req, res) => {
  const goal = { id: randomUUID(), ...validateGoal(req.body) };
  const data = store.getData();
  data.goals.push(goal);
  store.saveData(data);
  res.status(201).json(goal);
});

router.put('/goals/:id', (req, res) => {
  const data = store.getData();
  const index = data.goals.findIndex(item => item.id === req.params.id);
  if (index < 0) throw httpError(404, 'Goal not found.');
  data.goals[index] = { id: req.params.id, ...validateGoal(req.body) };
  store.saveData(data);
  res.json(data.goals[index]);
});

router.delete('/goals/:id', (req, res) => {
  const data = store.getData();
  const index = data.goals.findIndex(item => item.id === req.params.id);
  if (index < 0) throw httpError(404, 'Goal not found.');
  data.goals.splice(index, 1);
  store.saveData(data);
  res.json({ message: 'Goal deleted.' });
});

router.post('/goals/:id/deposit', (req, res) => {
  let amount;
  try {
    amount = validateAmount(req.body && req.body.amount, 'Deposit amount');
  } catch (error) {
    error.status = 400;
    throw error;
  }
  const data = store.getData();
  const goal = data.goals.find(item => item.id === req.params.id);
  if (!goal) throw httpError(404, 'Goal not found.');
  goal.saved = Math.min(goal.target, money(goal.saved + amount));
  store.saveData(data);
  res.json(goal);
});

router.get('/summary', (req, res) => {
  res.json(getSummary(req.query.month));
});

router.post('/reset', (req, res) => {
  res.json(store.resetData());
});

module.exports = router;
