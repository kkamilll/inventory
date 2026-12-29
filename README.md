# Invento

[![Testy](https://github.com/kkamilll/Inventory/actions/workflows/test.yml/badge.svg)](https://github.com/kkamilll/Inventory/actions/workflows/test.yml)

System ewidencji i inwentaryzacji majątku firmy: sprzęt z kodami QR, wydania pracownikom, serwis, spisy z natury i raporty.

**[Demo na żywo](https://kkamilll.github.io/Inventory/)** - działa w przeglądarce, na fikcyjnych danych, bez logowania.

![Pulpit](docs/screenshot.png)

## Funkcje

- **Zasoby:** automatyczne numery, własne pola, gwarancje, leasing, etykiety QR, import i eksport CSV
- **Wydania i zwroty:** termin zwrotu, podpis na ekranie, protokoły do druku lub PDF
- **Inwentaryzacja:** skanowanie czytnikiem lub kamerą, także bez internetu, rozliczenie braków i nadwyżek
- **Pozostałe:** transfery między oddziałami, serwis, materiały eksploatacyjne, licencje
- **Raporty:** 13 zestawień, m.in. amortyzacja, leasingi, gwarancje, koszty serwisu
- **Automatyzacja:** codzienne podsumowanie e-mail i kopie zapasowe
- **Wygoda:** motyw jasny i ciemny, widok mobilny, instalacja na telefonie (PWA)

## Uruchomienie

Wymaga Node.js 22.13 lub nowszego.

```bash
npm install
npm run seed   # opcjonalnie: dane demo
npm start      # http://localhost:3000
```

| Komenda | Opis |
| --- | --- |
| `npm run dev` | Uruchomienie z restartem po zmianach |
| `npm test` | Testy API, bezpieczeństwa i demo |
| `npm run build:demo` | Buduje demo do katalogu `dist/` |
| `npm run seed` | **Czyści bazę** i wgrywa dane demo (zablokowane w produkcji) |
| `npm run create-admin -- email haslo` | Tworzy administratora albo resetuje mu hasło |

Logowanie: `admin@firma.pl` / `admin123`, zmień hasło po pierwszym wejściu. Konta z danych demo:

| Konto demo | Hasło |
| --- | --- |
| `it@firma.pl` | `it123456` |
| `ksiegowosc@firma.pl` | `ksieg123` |
| `spis@firma.pl` | `spis1234` |
| `podglad@firma.pl` | `podglad1` |

## Konfiguracja

Lokalnie nic nie trzeba ustawiać. Pełna lista zmiennych: [`.env.example`](.env.example).

| Zmienna | Opis |
| --- | --- |
| `DATABASE_URL` | Adres PostgreSQL; bez niego działa SQLite |
| `DATA_DIR` | Katalog bazy lokalnej i załączników, na serwerze na trwałym dysku |
| `JWT_SECRET` | Klucz sesji, długi losowy ciąg |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Konto administratora tworzone przy pierwszym uruchomieniu |
| `APP_URL` | Publiczny adres aplikacji, potrzebny do resetu hasła przez e-mail |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Poczta do powiadomień i resetu hasła |

## Hosting

| | Gdzie | Baza | Co trzeba zrobić |
| --- | --- | --- | --- |
| **Teraz** | GitHub Pages (demo) | SQLite w przeglądarce, fikcyjne dane | nic, publikuje się samo |
| **Może być** | Na komputerze | SQLite | patrz [Uruchomienie](#uruchomienie) |
| **Później** | Serwer VPS albo Render, Railway, Fly.io | PostgreSQL | Docker, domena i HTTPS albo podłączenie repozytorium i trwały dysk |

Porównanie i kroki: [docs/hosting.md](docs/hosting.md).

## Bezpieczeństwo

5 ról sprawdzanych na serwerze, dziennik zmian, blokada konta po błędnych hasłach, CSP, ochrona CSRF i unieważnianie sesji. Szczegóły: [docs/security.md](docs/security.md).

## Budowa

Node.js, Express 5, SQLite lub PostgreSQL, interfejs w czystym JavaScript bez kroku budowania.

```
server/    API, baza, zadania cykliczne
public/    interfejs
scripts/   dane demo, konto administratora
demo/      wersja działająca w przeglądarce (GitHub Pages)
docs/      hosting i bezpieczeństwo
tests/     testy API, bezpieczeństwa i demo
```

Plany rozwoju: [TODO.md](TODO.md).

## Autor i licencja

Autor: [Kamil](https://github.com/kkamilll). Projekt nie ma otwartej licencji: kod można oglądać, użycie wymaga zgody autora.
