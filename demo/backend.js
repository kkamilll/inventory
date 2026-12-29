'use strict';
// Serwer aplikacji uruchomiony w przeglądarce: te same trasy z server/, moduły Node.js podmienia demo/build.js.
const initSqlJs = require('sql.js');
const sqlite = require('node:sqlite');
const { init, db } = require('../server/db');
const { ensureAdmin } = require('../server/bootstrap');
const errorHandler = require('../server/errors');
const routes = require('../server/routes');
const insertDemoData = require('../scripts/demo-data');

let cookie = '';

function response(resolve) {
  const headers = {};
  const res = {
    code: 200,
    status(code) { res.code = code; return res; },
    setHeader(k, v) { headers[k.toLowerCase()] = String(v); },
    type(t) { res.setHeader('Content-Type', t.includes('/') ? t : `text/${t}; charset=utf-8`); return res; },
    json(data) { res.setHeader('Content-Type', 'application/json'); res.send(JSON.stringify(data)); },
    send(body) { resolve({ status: res.code, headers, body }); },
    download(file, name) {
      res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
      require('fs').createReadStream(file).pipe(res);
    },
    cookie(name, value) { cookie = `${name}=${value}`; },
    clearCookie() { cookie = ''; },
  };
  return res;
}

/** Wykonuje zapytanie do API. body: tekst JSON albo Uint8Array (załącznik). */
exports.handle = (method, url, { headers = {}, body } = {}) => new Promise((resolve, reject) => {
  const { pathname, searchParams } = new URL(url, 'http://demo');
  const h = { cookie };
  for (const [k, v] of Object.entries(headers)) h[k.toLowerCase()] = v;
  const res = response(resolve);
  const req = {
    method, path: pathname.replace(/^\/api/, ''), query: Object.fromEntries(searchParams), headers: h, ip: 'demo',
    get: (name) => h[name.toLowerCase()],
  };
  try {
    if (typeof body === 'string') req.body = JSON.parse(body);
    else if (body) req.body = Buffer.from(body);
  } catch (e) { return errorHandler(Object.assign(e, { type: 'entity.parse.failed' }), req, res); }
  routes(req, res, (err) => errorHandler(err, req, res)).catch(reject);
});

exports.start = async (wasmBinary) => {
  sqlite.use(await initSqlJs({ wasmBinary }));
  await init();
  await ensureAdmin();
  await db.tx(insertDemoData);
};
