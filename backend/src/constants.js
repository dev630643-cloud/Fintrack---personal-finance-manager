'use strict';

const INCOME_CATEGORIES = ['Salary', 'Freelancing', 'Business', 'Investment', 'Other Income'];
const EXPENSE_CATEGORIES = [
  'Food', 'Shopping', 'Travel', 'Education', 'Bills', 'Entertainment',
  'Healthcare', 'Other Expenses'
];
const PAYMENT_METHODS = [
  'Cash', 'UPI', 'Net Banking', 'Credit Card', 'Debit Card', 'Bank Transfer', 'Other'
];
const BUDGET_CATEGORIES = [...EXPENSE_CATEGORIES, 'Total'];

module.exports = {
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  BUDGET_CATEGORIES
};
