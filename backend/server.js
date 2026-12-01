'use strict';

const express = require('express');
const cors = require('cors');
const routes = require('./src/routes');

const app = express();
const defaultOrigins = [
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:8080',
  'http://127.0.0.1:8080'
];
const allowedOrigins = (process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map(origin => origin.trim()).filter(Boolean)
  : defaultOrigins);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const error = new Error('Origin is not allowed by CORS.');
    error.status = 403;
    return callback(error);
  }
}));
app.use(express.json({ limit: '50kb' }));
app.use('/api', routes);
app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const malformedJson = error instanceof SyntaxError && error.status === 400 && 'body' in error;
  const status = malformedJson ? 400 : (error.status || 500);
  const message = malformedJson ? 'Malformed JSON request body.' :
    (status >= 500 ? 'An unexpected server error occurred.' : error.message);
  if (status >= 500) console.error(error);
  return res.status(status).json({ error: message });
});

const port = Number(process.env.PORT) || 5000;
if (require.main === module) {
  app.listen(port, () => console.log(`FinTrack API listening on port ${port}`));
}

module.exports = app;
