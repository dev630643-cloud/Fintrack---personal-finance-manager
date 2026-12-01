'use strict';

// For deployment, replace this URL with the Render service's /api URL.
const PRODUCTION_API_URL = 'https://fintrack-personal-finance-manager-bcu0.onrender.com/api';
const localHosts = ['localhost', '127.0.0.1', '::1'];
const isLocal = localHosts.includes(window.location.hostname);
window.FINTRACK_API_URL = isLocal
  ? 'http://localhost:5000/api'
  : PRODUCTION_API_URL.replace(/\/+$/, '');
