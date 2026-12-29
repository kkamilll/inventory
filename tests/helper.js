'use strict';
// Serwer testowy na tymczasowych danych. Musi być wczytany przed modułami z server/.
// Domyślnie SQLite. PostgreSQL: TEST_DATABASE_URL=postgres://... npm test (własny schemat, usuwany po testach).
const os = require('os');
const path = require('path');
const fs = require('fs');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'inventory-test-'));
const pgUrl = process.env.TEST_DATABASE_URL || '';
const schema = `test_${process.pid}`;

process.env.DATA_DIR = tmp;
process.env.DATABASE_URL = '';
process.env.APP_URL = '';
process.env.SMTP_HOST = '';
process.env.ADMIN_EMAIL = 'admin@test.pl';
process.env.ADMIN_PASSWORD = 'admin-test-123';

async function pgExec(sql) {
  const { Client } = require('pg');
  const client = new Client({ connectionString: pgUrl });
  await client.connect();
  try { await client.query(sql); } finally { await client.end(); }
}

const t = { base: '', cookie: '', tmp };
let server;

t.start = async () => {
  if (pgUrl) {
    await pgExec(`CREATE SCHEMA ${schema}`);
    const url = new URL(pgUrl);
    url.searchParams.set('options', `-c search_path=${schema}`);
    process.env.DATABASE_URL = url.href;
  }
  const { createApp } = require('../server/index');
  const app = await createApp();
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  t.base = `http://127.0.0.1:${server.address().port}`;
};

t.stop = async () => {
  server.closeAllConnections();
  server.close();
  await require('../server/db').db.close();
  if (pgUrl) await pgExec(`DROP SCHEMA ${schema} CASCADE`);
  fs.rmSync(tmp, { recursive: true, force: true });
};

t.api = async (method, url, body, { raw = false, headers = {} } = {}) => {
  const res = await fetch(t.base + url, {
    method,
    headers: { 'X-Requested-With': 'inventory', Cookie: t.cookie, ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? (raw ? body : JSON.stringify(body)) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) t.cookie = set.split(';')[0];
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : await res.text();
  return { status: res.status, data };
};

t.login = (email = 'admin@test.pl', password = 'admin-test-123') => t.api('POST', '/api/auth/login', { email, password });

module.exports = t;
