'use strict';
const os = require('os');
const path = require('path');
const express = require('express');
const config = require('./config');
const { init, db } = require('./db');
const errorHandler = require('./errors');
const { ensureAdmin } = require('./bootstrap');
const { startScheduler } = require('./jobs');

async function createApp() {
  await init();
  await ensureAdmin();

  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', /^\d+$/.test(config.trustProxy) ? Number(config.trustProxy) : config.trustProxy);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    // CSP: tylko własne skrypty - nawet gdyby ktoś przemycił HTML, przeglądarka nie wykona wstrzykniętego kodu.
    res.setHeader('Content-Security-Policy', [
      "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
      "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'",
      "form-action 'self'", "frame-ancestors 'self'",
    ].join('; '));
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (config.cookieSecure) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    next();
  });

  app.use('/api', require('./routes'));
  app.use(express.static(config.publicDir, { maxAge: config.production ? '1h' : 0 }));
  app.use((req, res, next) => {
    if (req.method === 'GET' && req.accepts('html')) return res.sendFile(path.join(config.publicDir, 'index.html'));
    next();
  });

  app.use(errorHandler);
  return app;
}

if (require.main === module) {
  createApp()
    .then((app) => {
      startScheduler();
      const server = app.listen(config.port, config.host, () => {
        console.log(`\n  Invento działa (${db.describe})`);
        console.log(`  → http://localhost:${config.port}`);
        if (config.host === '0.0.0.0') {
          for (const list of Object.values(os.networkInterfaces())) {
            for (const n of list || []) if (n.family === 'IPv4' && !n.internal) console.log(`  → http://${n.address}:${config.port}  (sieć lokalna)`);
          }
        }
        console.log('');
      });
      const shutdown = () => server.close(() => Promise.resolve(db.close && db.close()).finally(() => process.exit(0)));
      process.on('SIGTERM', shutdown);
      process.on('SIGINT', shutdown);
    })
    .catch((e) => {
      console.error('Nie udało się uruchomić aplikacji:', e);
      process.exit(1);
    });
}

module.exports = { createApp };
