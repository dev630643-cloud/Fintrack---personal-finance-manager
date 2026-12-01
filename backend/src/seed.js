'use strict';

const { randomUUID } = require('crypto');

function dateForMonth(year, monthIndex, day) {
  return new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);
}

function generateSeedData(now = new Date()) {
  const transactions = [];
  for (let offset = 2; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const year = date.getFullYear();
    const month = date.getMonth();
    const monthText = String(month + 1).padStart(2, '0');
    const ym = `${year}-${monthText}`;

    transactions.push({
      id: randomUUID(), title: 'Monthly Salary', amount: 55000, type: 'income',
      category: 'Salary', date: `${ym}-01`, method: 'Bank Transfer', desc: 'Monthly salary credit'
    });

    if (offset === 0) {
      transactions.push({
        id: randomUUID(), title: 'Freelance Website Project', amount: 15000, type: 'income',
        category: 'Freelancing', date: `${ym}-10`, method: 'UPI', desc: 'Website development project'
      });
    }

    const expenses = [
      ['Monthly Groceries', 4200, 'Food', 5, 'UPI'],
      ['Electricity Bill', 1800, 'Bills', 8, 'Net Banking'],
      ['Shopping Mall', 3500, 'Shopping', 12, 'Credit Card'],
      ['Netflix Subscription', 649, 'Entertainment', 15, 'Credit Card'],
      ['Medical Check-up', 1200, 'Healthcare', 18, 'Cash'],
      ['Course Subscription', 2999, 'Education', 20, 'UPI']
    ];
    expenses.forEach(([title, amount, category, day, method]) => {
      transactions.push({
        id: randomUUID(), title, amount, type: 'expense', category,
        date: dateForMonth(year, month, day), method, desc: ''
      });
    });
  }

  const year = now.getFullYear();
  const month = `${year}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const budgets = [
    ['Total', 25000], ['Food', 5000], ['Shopping', 4000], ['Bills', 3000], ['Entertainment', 1500]
  ].map(([category, amount]) => ({ id: randomUUID(), category, amount, month }));
  const goals = [
    { name: 'Emergency Fund', target: 100000, saved: 35000, date: `${year + 1}-03-31` },
    { name: 'New Laptop', target: 80000, saved: 60000, date: `${year}-12-31` },
    { name: 'Europe Trip', target: 150000, saved: 20000, date: `${year + 2}-06-15` }
  ].map(goal => ({ id: randomUUID(), ...goal }));

  return { transactions, budgets, goals };
}

module.exports = { generateSeedData };
