'use strict';
// Interfejs node:sqlite na bazie sql.js (SQLite w WebAssembly). Baza istnieje tylko w pamięci karty.
let SQL;

class DatabaseSync {
  constructor() { this.db = new SQL.Database(); }
  exec(sql) { this.db.exec(sql); }
  close() { this.db.close(); }
  prepare(sql) {
    const st = this.db.prepare(sql);
    const all = (...params) => {
      const rows = [];
      try {
        st.bind(params);
        while (st.step()) rows.push(st.getAsObject());
      } finally { st.reset(); }
      return rows;
    };
    return {
      all,
      get: (...params) => all(...params)[0],
      run: (...params) => { all(...params); return { changes: this.db.getRowsModified() }; },
    };
  }
}

module.exports = { DatabaseSync, use: (sql) => { SQL = sql; } };
