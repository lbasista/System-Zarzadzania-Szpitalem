# Frontend ZSZS

## Logowanie

Frontend korzysta z rzeczywistego API backendu. Najpierw przygotuj PostgreSQL zgodnie z dokumentacją modułu auth, w tym migrację database/03_auth.sql. Uruchom backend (npm start w katalogu backend) na porcie 3000, a następnie frontend (npm ci i npm run dev w katalogu frontend).

Vite przekazuje żądania /api do http://localhost:3000. Przy innym adresie backendu ustaw VITE_API_URL w konfiguracji środowiska frontendu (adres bazowy bez /api) lub zmień konfigurację proxy. W produkcji preferowany jest HTTPS i reverse proxy udostępniający /api pod tym samym originem co frontend.

Logowanie działa przez POST /api/auth/login, profil przez GET /api/auth/me, a wylogowanie przez POST /api/auth/logout. Token jest wyłącznie w pamięci React, więc odświeżenie strony wymaga ponownego logowania. Nie ma powrotu do mockData.js. Obecne panele po zalogowaniu nadal są demonstracyjne; kolejne moduły wykorzystają uprawnienia zwrócone przez API.

Profil i sesja są sprawdzane przy aktywności użytkownika nie częściej niż co 30 sekund. Nie ma cyklicznych żądań do backendu bez aktywności użytkownika. Lokalny limit bezczynności wynosi 10 minut; serwer może zakończyć sesję wcześniej (np. blokada konta lub odstęp między potwierdzeniami aktywności). Maksymalny czas sesji wynosi 12 godzin. W razie problemu z wylogowaniem na serwerze token jest usuwany lokalnie, a użytkownik otrzymuje komunikat.

Testy klienta API: npm test (Node.js 22, symulowane odpowiedzi HTTP). Testy nie zastępują uruchomienia aplikacji z rzeczywistym backendem i PostgreSQL.
