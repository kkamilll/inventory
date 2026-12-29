'use strict';
const express = require('express');
const config = require('../config');
const { db } = require('../db');
const {
  verifyPassword, fakeVerify, hashPassword, validatePassword, issueToken, issueResetToken, verifyResetToken,
  setSessionCookie, clearSessionCookie, authenticate, publicUser,
  loginLimiter, resetLoginLimiter, checkAccountLockout, recordFailedLogin, resetAccountLockout,
} = require('../auth');
const { sendMail, smtpConfigured } = require('../mailer');
const { HttpError, now, esc, logActivity, getSettings } = require('../util');

const r = express.Router();
r.use(express.json({ limit: '100kb' }));

r.post('/login', loginLimiter, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  checkAccountLockout(email);
  const user = email ? await db.get('SELECT * FROM users WHERE LOWER(email) = ?', [email]) : null;
  if (!user) fakeVerify(password);
  if (!user || !verifyPassword(password, user.password_hash)) {
    recordFailedLogin(email);
    throw new HttpError(401, 'Nieprawidłowy e-mail lub hasło');
  }
  if (!user.active) throw new HttpError(403, 'Konto zostało zablokowane');
  resetLoginLimiter(req);
  resetAccountLockout(email);
  await db.run('UPDATE users SET last_login_at = ? WHERE id = ?', [now(), user.id]);
  await logActivity(user, 'login', 'users', user.id, `Logowanie: ${user.email}`);
  const token = issueToken(user);
  setSessionCookie(res, token);
  res.json({ user: publicUser(user), token: req.body?.want_token ? token : undefined });
});

r.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

r.get('/me', authenticate, async (req, res) => {
  res.json({ user: publicUser(req.user), settings: await getSettings() });
});

r.post('/password', authenticate, async (req, res) => {
  const { current, next } = req.body || {};
  if (!verifyPassword(current || '', req.user.password_hash)) throw new HttpError(400, 'Obecne hasło jest nieprawidłowe');
  validatePassword(next);
  const tv = (req.user.token_version || 0) + 1;
  await db.run('UPDATE users SET password_hash = ?, token_version = ? WHERE id = ?', [hashPassword(next), tv, req.user.id]);
  await logActivity(req, 'update', 'users', req.user.id, 'Zmiana własnego hasła (inne sesje wylogowane)');
  setSessionCookie(res, issueToken({ ...req.user, token_version: tv })); // bieżąca sesja zostaje
  res.json({ ok: true });
});

// Wylogowanie ze wszystkich urządzeń
r.post('/logout-all', authenticate, async (req, res) => {
  await db.run('UPDATE users SET token_version = token_version + 1 WHERE id = ?', [req.user.id]);
  await logActivity(req, 'update', 'users', req.user.id, 'Wylogowanie ze wszystkich urządzeń');
  clearSessionCookie(res);
  res.json({ ok: true });
});

// Reset zapomnianego hasła (wymaga skonfigurowanego SMTP)
r.post('/forgot-password', loginLimiter, async (req, res) => {
  if (!smtpConfigured()) throw new HttpError(400, 'Reset hasła przez e-mail wymaga konfiguracji SMTP. Poproś administratora o zmianę hasła.');
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) throw new HttpError(400, 'Podaj adres e-mail');
  const s = await getSettings();
  // Adres linku tylko z konfiguracji. Nagłówek Host podaje klient, więc link mógłby prowadzić na obcą stronę.
  const base = (s.app_url || config.appUrl || (config.production ? '' : `http://localhost:${config.port}`)).replace(/\/+$/, '');
  if (!base) throw new HttpError(400, 'Reset hasła przez e-mail wymaga publicznego adresu aplikacji (Ustawienia lub zmienna APP_URL).');
  const user = await db.get('SELECT * FROM users WHERE LOWER(email) = ? AND active = 1', [email]);
  if (user) {
    const link = `${base}/#/reset?token=${encodeURIComponent(issueResetToken(user))}`;
    // Bez czekania na wysyłkę: czas odpowiedzi i błąd poczty nie zdradzają, czy konto istnieje.
    sendMail({
      to: user.email,
      subject: `Invento - reset hasła (${s.company_name})`,
      html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111">
        <p>Otrzymaliśmy prośbę o ustawienie nowego hasła do konta <b>${esc(user.email)}</b>.</p>
        <p><a href="${esc(link)}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:6px">Ustaw nowe hasło</a></p>
        <p style="color:#666;font-size:12px">Link jest ważny 30 minut i jednorazowy. Jeśli to nie Ty prosiłeś o reset, zignoruj tę wiadomość.</p></div>`,
      text: `Ustaw nowe hasło (link ważny 30 min): ${link}`,
    }).catch((e) => console.error('[mail] reset hasła:', e.message));
    await logActivity(user, 'update', 'users', user.id, 'Wysłano link do resetu hasła');
  }
  // Zawsze zwracamy ok, żeby nie ujawniać, czy konto istnieje w systemie.
  res.json({ ok: true });
});

r.post('/reset-password', loginLimiter, async (req, res) => {
  const { token, password } = req.body || {};
  const payload = verifyResetToken(token);
  validatePassword(password);
  const user = await db.get('SELECT * FROM users WHERE id = ?', [payload.sub]);
  if (!user || !user.active || (payload.tv || 0) !== (user.token_version || 0) || payload.ph !== String(user.password_hash || '').slice(-16)) {
    throw new HttpError(400, 'Link do resetu hasła jest nieprawidłowy lub został już użyty');
  }
  const tv = (user.token_version || 0) + 1;
  await db.run('UPDATE users SET password_hash = ?, token_version = ? WHERE id = ?', [hashPassword(password), tv, user.id]);
  resetAccountLockout(user.email);
  await logActivity(user, 'update', 'users', user.id, 'Zresetowano hasło przez link e-mail');
  res.json({ ok: true });
});

module.exports = r;
