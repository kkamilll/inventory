'use strict';
// Serwer demo (te same trasy co w aplikacji, moduły Node.js podmienione na przeglądarkowe).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { options, build } = require('../demo/build');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'inventory-demo-'));
let demo;

const api = async (method, url, body) => {
  const res = await demo.handle(method, '/api' + url, { headers: { 'X-Requested-With': 'inventory' }, body: body && JSON.stringify(body) });
  return { ...res, data: /json/.test(res.headers['content-type']) ? JSON.parse(res.body) : res.body };
};
const login = (email, password) => api('POST', '/auth/login', { email, password });

before(async () => {
  const outfile = path.join(tmp, 'backend.mjs');
  await require('esbuild').build({ ...options, stdin: { contents: "export { start, handle } from './backend.js'", resolveDir: path.join(__dirname, '../demo') }, outfile });
  demo = await import(pathToFileURL(outfile));
  await demo.start(fs.readFileSync(require.resolve('sql.js/dist/sql-wasm.wasm')));
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('demo: logowanie, widoki i raporty', async () => {
  assert.equal((await api('GET', '/assets')).status, 401);
  assert.equal((await login('admin@firma.pl', 'zle-haslo')).status, 401);
  assert.equal((await login('admin@firma.pl', 'admin123')).status, 200);
  for (const url of ['/auth/me', '/lookups', '/assets', '/assignments', '/transfers', '/maintenance', '/audits', '/consumables', '/licenses', '/employees',
    '/branches', '/locations', '/categories', '/suppliers', '/users', '/activity', '/settings', '/admin/jobs', '/admin/backup', '/reports/dashboard',
    ...(await api('GET', '/reports')).data.map((r) => '/reports/' + r.id)]) {
    assert.equal((await api('GET', url)).status, 200, url);
  }
  assert.equal((await api('GET', '/nie-ma')).status, 404);
});

test('demo: wydanie, zwrot, spis, etykieta QR, CSV i kopia', async () => {
  const [a] = (await api('GET', '/assets?status=available')).data.rows;
  const emp = (await api('GET', '/employees?active=1')).data[0];
  const issued = await api('POST', '/assignments', { asset_ids: [a.id], employee_id: emp.id });
  assert.equal(issued.status, 201);
  assert.match((await api('GET', '/assignments/protocol?ids=' + issued.data.ids[0])).body, /PROTOKÓŁ WYDANIA/);
  assert.equal((await api('POST', '/assignments', { asset_ids: [a.id], employee_id: emp.id })).status, 409);
  assert.equal((await api('POST', '/assignments/return', { ids: issued.data.ids })).status, 200);
  const audit = (await api('GET', '/audits')).data[0];
  const { items } = (await api('GET', '/audits/' + audit.id)).data;
  assert.equal((await api('POST', `/audits/${audit.id}/scan`, { code: items.find((i) => !i.found).tag })).data.result, 'found');
  assert.match((await api('GET', '/assets/labels?ids=' + a.id)).body, /<svg/);
  assert.match((await api('GET', '/assets/export.csv')).body, /Nr inwentarzowy/);
  assert.equal((await api('POST', '/admin/backups')).data.backups.length, 1);
});

test('demo: uprawnienia działają jak w aplikacji', async () => {
  await login('podglad@firma.pl', 'podglad1');
  assert.equal((await api('POST', '/assets', { name: 'X' })).status, 403);
  assert.equal((await api('GET', '/users')).status, 403);
  assert.equal((await api('GET', '/assets')).data.rows[0].purchase_price, undefined);
});

test('demo: strona nie ma ścieżek bezwzględnych (działa w podkatalogu)', async () => {
  const out = path.join(tmp, 'dist');
  await build(out);
  const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /(src|href)="\//);
  for (const [, file] of html.matchAll(/(?:src|href)="(?!https)([^"#]+)"/g)) assert.ok(fs.existsSync(path.join(out, file)), file);
});
