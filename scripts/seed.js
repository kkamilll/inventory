'use strict';
// npm run seed        → czyści bazę i wgrywa dane demo
// npm run seed:clean  → czyści bazę i zostawia tylko konto administratora
const { init, db } = require('../server/db');
const { TABLES } = require('../server/schema');
const { hashPassword } = require('../server/auth');
const { uuid, now, insertSql } = require('../server/util');
const insertDemoData = require('./demo-data');

const clean = process.argv.includes('--clean');

async function main() {
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    console.error('Odmowa: NODE_ENV=production. Ten skrypt KASUJE wszystkie dane i tworzy konta demo ze słabymi hasłami.\nJeśli na pewno tego chcesz, dodaj --force.');
    process.exit(1);
  }
  await init();
  await db.tx(async (t) => {
    for (const table of [...TABLES].reverse()) await t.run(`DELETE FROM ${table}`);
    await t.run(...insertSql('users', { id: uuid(), email: 'admin@firma.pl', name: 'Administrator', password_hash: hashPassword('admin123'), role: 'admin', active: 1, created_at: now() }));
    if (!clean) await insertDemoData(t);
  });
  console.log(clean
    ? 'Baza wyczyszczona. Konto: admin@firma.pl / admin123'
    : 'Dane demo wgrane. Konta: admin@firma.pl/admin123, it@firma.pl/it123456, ksiegowosc@firma.pl/ksieg123, spis@firma.pl/spis1234, podglad@firma.pl/podglad1');
  await db.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
