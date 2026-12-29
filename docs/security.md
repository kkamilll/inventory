# Bezpieczeństwo

## Zastosowane zabezpieczenia

| Obszar | Rozwiązanie |
|---|---|
| Hasła | skrót scrypt z losową solą, minimum 8 znaków |
| Sesje | JWT w ciasteczku `httpOnly` + `SameSite=Lax` (`Secure` w produkcji); zmiana hasła, reset przez administratora i „Wyloguj ze wszystkich urządzeń” unieważniają wcześniejsze sesje |
| Logowanie | limit 10 prób na 15 minut z jednego adresu IP, blokada konta na 15 minut po 5 błędnych hasłach |
| Reset hasła | link jednorazowy, ważny 30 minut, adres tylko z konfiguracji; odpowiedź nie zdradza, czy konto istnieje |
| CSRF | zapytania modyfikujące wymagają nagłówka `X-Requested-With` |
| XSS | escapowanie danych w szablonach, walidacja pól (np. kolor kategorii), nagłówek **CSP** (`script-src 'self'`, bez skryptów inline) |
| Uprawnienia | sprawdzane na serwerze dla każdej operacji; ceny, koszty, klucze licencji i dokumenty (faktury, umowy) ukryte przed rolami bez dostępu; wpisy o kontach i logowaniach widzi tylko administrator |
| SQL | wyłącznie zapytania parametryzowane; sortowanie i kolumny z białej listy |
| CSV | tekst, który Excel uznałby za formułę, jest poprzedzony apostrofem |
| Pliki | zapis pod losową nazwą; podgląd w przeglądarce tylko dla obrazów i PDF, z osobną restrykcyjną polityką CSP |
| Nagłówki | `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS (przy HTTPS) |
| Dane offline | po wylogowaniu usuwane z pamięci urządzenia |
| Zależności | 5 bibliotek; `npm audit` przy każdych testach na GitHubie |

## Wymagania przy wdrożeniu

- **Tylko HTTPS**, np. przez Caddy lub nginx z Let's Encrypt. Port 3000 nie powinien być dostępny z internetu.
- Ustaw własne `JWT_SECRET` i `ADMIN_PASSWORD`; zmień hasło administratora po pierwszym logowaniu.
- Na komputerze aplikacja jest widoczna w sieci lokalnej. Zmień hasło `admin123` albo ustaw `HOST=127.0.0.1`.
- **Nie uruchamiaj `npm run seed` na serwerze:** czyści dane i tworzy konta demo ze słabymi hasłami. Przy `NODE_ENV=production` skrypt odmawia działania.
- Przechowuj kopie zapasowe także poza serwerem. Zawierają skróty haseł, więc traktuj je jak dane poufne.

## Możliwe dalsze kroki

Zobacz [TODO](../TODO.md).
