# TODO

## Hosting

- [ ] Wybrać hosting: VPS z Dockerem (`docker compose up -d`) albo platformę (Render / Railway / Fly.io) — zobacz [docs/hosting.md](docs/hosting.md)
- [ ] Skonfigurować bazę **PostgreSQL** (`DATABASE_URL`) i trwały dysk dla katalogu `DATA_DIR` (załączniki i kopie zapasowe)
- [ ] Ustawić zmienne środowiskowe w produkcji: `NODE_ENV=production`, silny `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `TZ=Europe/Warsaw`
- [ ] Podpiąć własną domenę i **HTTPS** (np. Caddy / nginx + Let's Encrypt — wymagane dla skanowania kamerą i PWA)
- [ ] Po pierwszym logowaniu zmienić hasło administratora i wpisać publiczny adres aplikacji w **Ustawienia → Kody QR**
- [ ] Przenieść dane lokalne na hosting (eksport **Kopia z załącznikami** → import **Przywróć z pliku**)

## Przed produkcją

- [ ] Skonfigurować serwer **SMTP** (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`)
- [ ] Przetestować wysyłkę codziennych alertów e-mail (**Ustawienia → Powiadomienia → Podgląd / Wyślij teraz**) oraz linku „Nie pamiętam hasła”
- [ ] Ustalić cykliczne kopiowanie plików z `data/backups` poza serwer (np. chmura / drugi serwer)

## Pomysły

- [ ] Dodać podstawowe testy E2E interfejsu w przeglądarce (np. Playwright: logowanie, dodanie zasobu, wydanie/zwrot, inwentaryzacja)
- [ ] Dwuskładnikowe uwierzytelnianie (2FA / TOTP) dla kont administratorów
- [ ] Logowanie firmowe SSO (Microsoft 365 / Google Workspace)
- [ ] Eksport protokołów i raportów bezpośrednio do pliku PDF po stronie serwera (oprócz wydruku z przeglądarki)
- [ ] Powiadomienia o planowanych przeglądach technicznych (cykliczne zadania serwisowe)

## Zrobione

- [x] Dodać workflow GitHub Actions (`.github/workflows/test.yml`), który uruchamia `npm test` przy każdym pushu i PR
- [x] Rozszerzyć testy API w `tests/api.test.js` o przypadki brzegowe (załączniki, etykiety, protokoły, reset hasła, blokada konta)
- [x] Resetowanie zapomnianego hasła przez jednorazowy link wysłany na e-mail (działa po konfiguracji SMTP)
- [x] Blokada konta po 5 nieudanych próbach logowania (uzupełnienie limitu per IP)
- [x] Masowy druk etykiet QR z wyborem układu (arkusz A4 / drukarka termiczna)
- [x] Własne szablony treści oświadczeń na protokołach wydania i zwrotu (konfigurowalne w Ustawieniach)
