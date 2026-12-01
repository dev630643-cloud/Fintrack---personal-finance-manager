'use strict';

const {
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  BUDGET_CATEGORIES
} = require('./constants');

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidMonth(value) {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false;
  return Number(value.slice(0, 4)) > 0;
}

function money(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function validateAmount(value, label = 'Amount') {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw validationError(`${label} must be a number greater than 0.`);
  }
  return money(amount);
}

function requiredText(value, label, maxLength) {
  if (typeof value !== 'string' || !value.trim()) {
    throw validationError(`${label} is required.`);
  }
  const text = value.trim();
  if (text.length > maxLength) {
    throw validationError(`${label} must be ${maxLength} characters or fewer.`);
  }
  return text;
}

function validateTransaction(body) {
  if (!isObject(body)) throw validationError('Transaction must be a JSON object.');
  const title = requiredText(body.title, 'Title', 80);
  const type = body.type;
  if (type !== 'income' && type !== 'expense') throw validationError('Type must be income or expense.');
  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!categories.includes(body.category)) throw validationError('Category is not valid for this transaction type.');
  if (!PAYMENT_METHODS.includes(body.method)) throw validationError('Payment method is not supported.');
  if (!isValidDate(body.date)) throw validationError('Date must be a valid date in YYYY-MM-DD format.');
  const desc = body.desc === undefined ? '' : body.desc;
  if (typeof desc !== 'string' || desc.length > 200) {
    throw validationError('Description must be 200 characters or fewer.');
  }
  return {
    title,
    amount: validateAmount(body.amount),
    type,
    category: body.category,
    date: body.date,
    method: body.method,
    desc: desc.trim()
  };
}

function validateBudget(body) {
  if (!isObject(body)) throw validationError('Budget must be a JSON object.');
  if (!BUDGET_CATEGORIES.includes(body.category)) throw validationError('Budget category is not supported.');
  if (!isValidMonth(body.month)) throw validationError('Month must be in YYYY-MM format.');
  return {
    category: body.category,
    amount: validateAmount(body.amount, 'Budget amount'),
    month: body.month
  };
}

function validateGoal(body) {
  if (!isObject(body)) throw validationError('Goal must be a JSON object.');
  const name = requiredText(body.name, 'Goal name', 60);
  const target = validateAmount(body.target, 'Target amount');
  const saved = body.saved === undefined ? 0 : Number(body.saved);
  if (!Number.isFinite(saved) || saved < 0) throw validationError('Saved amount must be 0 or greater.');
  const roundedSaved = money(saved);
  if (roundedSaved > target) throw validationError('Saved amount cannot exceed the target.');
  if (!isValidDate(body.date)) throw validationError('Target date must be a valid date in YYYY-MM-DD format.');
  return { name, target, saved: roundedSaved, date: body.date };
}

module.exports = {
  validateTransaction,
  validateBudget,
  validateGoal,
  validateAmount,
  isValidMonth,
  money,
  isValidDate
};
