'use strict';
// Zamiana błędów (także z bazy danych) na czytelną odpowiedź JSON.
const config = require('./config');
const { HttpError } = require('./util');

// Express rozpoznaje obsługę błędów po czterech argumentach.
module.exports = function errorHandler(err, req, res, next) {
  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Błąd serwera';
  const msg = String(err.message || '');
  if (err.code === '23505' || /UNIQUE constraint failed/.test(msg)) {
    status = 409;
    message = 'Rekord o takiej wartości już istnieje (np. numer inwentarzowy lub e-mail)';
  } else if (err.code === '23503' || /FOREIGN KEY constraint failed/.test(msg)) {
    status = 409;
    message = 'Nie można wykonać operacji - rekord jest powiązany z innymi danymi';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Plik lub dane są za duże';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Nieprawidłowy format danych';
  }
  if (status >= 500) {
    console.error(err);
    if (config.production) message = 'Wewnętrzny błąd serwera';
  }
  res.status(status).json({ error: message, details: err instanceof HttpError ? err.details : undefined });
};
