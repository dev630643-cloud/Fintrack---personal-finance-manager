'use strict';

const fs = require('fs');
const path = require('path');
const { generateSeedData } = require('./seed');

const defaultFile = path.join(__dirname, '..', 'data', 'db.json');
const dataFile = process.env.DATA_FILE
  ? path.resolve(process.env.DATA_FILE)
  : defaultFile;

function write(data) {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  const tempFile = `${dataFile}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempFile, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  try {
    fs.renameSync(tempFile, dataFile);
  } catch (error) {
    try { fs.unlinkSync(tempFile); } catch (cleanupError) { /* preserve original write error */ }
    throw error;
  }
}

function read() {
  const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  if (!parsed || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.budgets) ||
      !Array.isArray(parsed.goals)) {
    throw new Error('Data file has an invalid FinTrack database shape.');
  }
  return parsed;
}

function initialize() {
  if (!fs.existsSync(dataFile)) write(generateSeedData());
}

function getData() {
  initialize();
  return read();
}

function saveData(data) {
  write(data);
  return data;
}

function resetData() {
  const seed = generateSeedData();
  write(seed);
  return seed;
}

module.exports = { getData, saveData, resetData, dataFile };
