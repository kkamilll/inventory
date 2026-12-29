'use strict';
// Testy bezpieczeństwa: sesje, uprawnienia ról, dane od użytkownika.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const t = require('./helper');

const { api, login } = t;
const ROLES = ['manager', 'accountant', 'auditor', 'viewer'];
let asset, emp, supplier;

before(async () => {
  await t.start();
  await login();
  for (const role of ROLES) {
    assert.equal((await api('POST', '/api/users', { email: `${role}@test.pl`, name: role, role, password: `${role}-test-123` })).status, 201);
  }
  emp = (await api('POST', '/api/employees', { first_name: 'Jan', last_name: 'Test' })).data;
  supplier = (await api('POST', '/api/suppliers', { name: 'Dostawca' })).data;
  asset = (await api('POST', '/api/assets', { name: 'Laptop', tag: 'T-1', purchase_price: 5000, invoice_no: 'FV/1', lease_monthly: 100 })).data;
});
after(t.stop);

const as = (role) => login(`${role}@test.pl`, `${role}-test-123`);

test('bez logowania API nie zwraca danych', async () => {
  const saved = t.cookie;
  t.cookie = '';
  for (const url of ['/assets', '/employees', '/users', '/licenses', '/settings', '/activity', '/lookups', '/search?q=lap', '/reports/dashboard',
    '/admin/backup', '/attachments?entity=assets&entity_id=x', '/assets/export.csv', '/assignments/protocol?ids=x']) {
    assert.equal((await api('GET', '/api' + url)).status, 401, url);
  }
  t.cookie = 'inv_session=%E0%A4%A'; // uszkodzone ciasteczko to brak sesji, nie błąd serwera
  assert.equal((await api('GET', '/api/assets')).status, 401);
  t.cookie = saved;
});

test('role: operacje zapisu tylko dla uprawnionych', async () => {
  const cases = [
    ['POST', '/api/users', { email: 'x@test.pl', name: 'x', password: 'haslo-1234' }, []],
    ['PUT', '/api/settings', {}, []],
    ['GET', '/api/admin/backup', undefined, []],
    ['POST', '/api/admin/restore', {}, []],
    ['POST', '/api/assets', { name: 'Nowy' }, ['manager']],
    ['POST', '/api/assets/import', { csv: 'Nazwa\nA' }, ['manager']],
    ['POST', '/api/employees', { first_name: 'A', last_name: 'B' }, ['manager']],
    ['POST', '/api/suppliers', { name: 'S' }, ['manager', 'accountant']],
    ['POST', '/api/licenses', { name: 'L' }, ['manager', 'accountant']],
    ['GET', '/api/reports/depreciation', undefined, ['manager', 'accountant']],
    ['GET', '/api/reports/by-status', undefined, ['manager', 'accountant', 'auditor']],
  ];
  for (const role of ROLES) {
    await as(role);
    for (const [method, url, body, allowed] of cases) {
      const { status } = await api(method, url, body);
      assert.equal(status !== 403, allowed.includes(role), `${role}: ${method} ${url} -> ${status}`);
    }
  }
});

test('nikt nie nada sobie wyższej roli, zablokowane konto traci dostęp od razu', async () => {
  await as('viewer');
  const viewer = (await api('GET', '/api/auth/me')).data.user;
  assert.equal((await api('PUT', '/api/users/' + viewer.id, { role: 'admin' })).status, 403);
  const session = t.cookie;
  await login();
  await api('PUT', '/api/users/' + viewer.id, { active: false });
  const admin = t.cookie;
  t.cookie = session;
  assert.equal((await api('GET', '/api/assets')).status, 401);
  t.cookie = admin;
  await api('PUT', '/api/users/' + viewer.id, { active: true });
});

test('role bez finansów nie widzą cen, faktur ani dokumentów', async () => {
  await login();
  const url = `/api/attachments?entity=assets&entity_id=${asset.id}`;
  const pdf = (await api('POST', url + '&name=faktura.pdf', '%PDF-1.4', { raw: true, headers: { 'Content-Type': 'application/pdf' } })).data;
  const png = (await api('POST', url + '&name=foto.png', 'png', { raw: true, headers: { 'Content-Type': 'image/png' } })).data;
  const item = (await api('POST', '/api/consumables', { name: 'Toner', unit_price: 300 })).data;
  const ticket = (await api('POST', '/api/maintenance', { asset_id: asset.id, title: 'Naprawa' })).data;
  await api('POST', `/api/maintenance/${ticket.id}/close`, { cost: 98765.25 });

  for (const role of ['viewer', 'auditor']) {
    await as(role);
    const card = (await api('GET', '/api/assets/' + asset.id)).data;
    assert.equal(card.asset.purchase_price, undefined);
    assert.equal(card.asset.invoice_no, undefined);
    assert.ok(!JSON.stringify(card).includes('98765.25'), 'koszt serwisu');
    assert.deepEqual(card.attachments.map((a) => a.id), [png.id]);
    assert.deepEqual((await api('GET', url)).data.map((a) => a.id), [png.id]);
    assert.equal((await api('GET', `/api/attachments/${pdf.id}/file`)).status, 403);
    assert.equal((await api('GET', `/api/attachments/${png.id}/file`)).status, 200);
    assert.equal((await api('GET', '/api/consumables/' + item.id)).data.unit_price, undefined);
    assert.ok(!(await api('GET', '/api/assets/export.csv')).data.includes('FV/1'));
  }
  await as('accountant');
  assert.equal((await api('GET', `/api/attachments/${pdf.id}/file`)).status, 200);
});

test('dziennik: wpisy o kontach i logowaniach tylko dla administratora', async () => {
  const entities = async () => {
    const log = (await api('GET', '/api/activity?page_size=500')).data.rows;
    const recent = (await api('GET', '/api/reports/dashboard')).data.recent;
    return new Set([...log, ...recent].map((x) => x.entity));
  };
  await as('viewer');
  const seen = await entities();
  assert.ok(seen.has('assets') && !seen.has('users') && !seen.has('settings'));
  assert.equal((await api('GET', '/api/activity?entity=users')).data.total, 0);
  await login();
  assert.ok((await entities()).has('users'));
});

test('token z linku resetu hasła nie działa jako sesja', async () => {
  const { db } = require('../server/db');
  const { issueResetToken } = require('../server/auth');
  const token = issueResetToken(await db.get("SELECT * FROM users WHERE email = 'admin@test.pl'"));
  const res = await fetch(t.base + '/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 401);
});

test('link resetu hasła ignoruje nagłówek Host', async () => {
  const mailer = require('nodemailer');
  const original = mailer.createTransport;
  const sent = [];
  mailer.createTransport = () => ({ sendMail: async (m) => { sent.push(m); } });
  process.env.SMTP_HOST = 'smtp.test';
  try {
    // fetch nie pozwala ustawić Host, więc zwykłe http
    const { hostname, port } = new URL(t.base);
    const status = await new Promise((resolve, reject) => {
      const req = require('http').request({
        hostname, port, method: 'POST', path: '/api/auth/forgot-password',
        headers: { Host: 'zly.example', 'X-Requested-With': 'inventory', 'Content-Type': 'application/json' },
      }, (res) => { res.resume(); resolve(res.statusCode); });
      req.on('error', reject);
      req.end(JSON.stringify({ email: 'viewer@test.pl' }));
    });
    assert.equal(status, 200);
    assert.equal(sent.length, 1);
    assert.match(sent[0].text, /http:\/\/localhost:\d+\/#\/reset\?token=/);
    assert.ok(!sent[0].text.includes('zly.example'));
    // nieistniejące konto: ta sama odpowiedź, bez wiadomości
    assert.equal((await api('POST', '/api/auth/forgot-password', { email: 'nikt@test.pl' })).status, 200);
    assert.equal(sent.length, 1);
  } finally {
    mailer.createTransport = original;
    process.env.SMTP_HOST = '';
  }
});

test('CSV: formuły są unieszkodliwiane, telefony i import wracają bez zmian', async () => {
  await login();
  await api('POST', '/api/employees', { first_name: '=HYPERLINK("http://zly.example")', last_name: 'X', phone: '+48 600 000 000' });
  const csv = (await api('GET', '/api/employees?format=csv')).data;
  assert.ok(csv.includes(`"'=HYPERLINK(""http://zly.example"")"`));
  assert.ok(csv.includes(';+48 600 000 000;'));
  await api('POST', '/api/assets', { name: '=1+1', tag: 'T-CSV' });
  await api('POST', '/api/assets/import', { csv: (await api('GET', '/api/assets/export.csv?q=T-CSV')).data });
  assert.equal((await api('GET', '/api/assets/lookup?code=T-CSV')).data.name, '=1+1');
});

test('import CSV: błąd wiersza nie psuje reszty, wydany sprzęt nie zmienia statusu', async () => {
  await login();
  await api('POST', '/api/assets', { name: 'Telefon', tag: 'T-2' });
  const { id } = (await api('GET', '/api/assets/lookup?code=T-2')).data;
  assert.equal((await api('POST', '/api/assignments', { asset_ids: [id], employee_id: emp.id })).status, 201);
  const { db } = require('../server/db');
  const uniq = 'CREATE UNIQUE INDEX test_serial ON assets(serial)'; // wymusza błąd bazy w środku importu
  await db.exec(uniq);
  const r = await api('POST', '/api/assets/import', {
    csv: 'Nr inwentarzowy;Nazwa;Nr seryjny;Status;Kategoria\nT-2;Telefon 2;;Dostępny;\nT-3;A;S1;;\nT-4;B;S1;;Tylko w błędnym\nT-5;C;S2;;Tylko w błędnym',
  });
  await db.exec('DROP INDEX test_serial');
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual([r.data.updated, r.data.created, r.data.errors.length], [1, 2, 1]);
  const a = (await api('GET', '/api/assets/' + id)).data.asset;
  assert.equal(a.name, 'Telefon 2');
  assert.equal(a.status, 'assigned');
  assert.equal((await api('GET', '/api/assets/lookup?code=T-5')).data.category_name, 'Tylko w błędnym');
});

test('jednoczesne wydanie tego samego sprzętu udaje się tylko raz', async () => {
  await login();
  const a = (await api('POST', '/api/assets', { name: 'Monitor' })).data;
  const results = await Promise.all(Array.from({ length: 5 }, () => api('POST', '/api/assignments', { asset_ids: [a.id], employee_id: emp.id })));
  assert.deepEqual(results.map((x) => x.status).sort(), [201, 409, 409, 409, 409]);
  assert.equal((await api('GET', '/api/assignments?asset_id=' + a.id)).data.length, 1);
});

test('SQL i HTML od użytkownika są traktowane jak zwykły tekst', async () => {
  await login();
  const evil = `'; DROP TABLE assets; --`;
  assert.equal((await api('GET', '/api/assets?q=' + encodeURIComponent(evil))).status, 200);
  assert.equal((await api('GET', '/api/assets?sort=' + encodeURIComponent('tag; DROP TABLE assets'))).status, 200);
  assert.equal((await api('GET', '/api/suppliers?kind=' + encodeURIComponent(evil))).status, 200);
  assert.equal((await api('GET', '/api/suppliers/' + supplier.id)).status, 200);
  assert.equal((await api('GET', '/api/assets/lookup?code=' + encodeURIComponent('/a/%E0%A4%A'))).status, 404);
  const a = (await api('POST', '/api/assets', { name: '<script>alert(1)</script>' })).data;
  const label = (await api('GET', '/api/assets/labels?ids=' + a.id)).data;
  assert.ok(!label.includes('<script>alert') && label.includes('&lt;script&gt;alert'));
});
