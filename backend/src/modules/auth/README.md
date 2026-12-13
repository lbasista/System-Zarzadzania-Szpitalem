# Moduł logowania

Przed uruchomieniem backendu wykonaj na bazie `zszs` migrację `database/03_auth.sql` (po `01_init.sql` i opcjonalnym `02_seed.sql`). Dla istniejącej bazy wykonaj tylko migrację, bez ponownego seeda. Po dodaniu danych demonstracyjnych można ponownie uruchomić migrację, aby uzupełnić aliasy. Kolumna `login` jest opcjonalna i unikalna; niejednoznaczne aliasy wymagają ręcznego przypisania. Hasła pozostają w formacie bcrypt (koszt 12 dla nowych hashy). Ustaw własny, losowy `JWT_SECRET` zamiast wartości przykładowej.

| Metoda i ścieżka | Działanie |
| --- | --- |
| `POST /api/auth/login` | JSON: `email` albo `login` oraz `haslo`; odpowiedź `token`, `rola`. |
| `GET /api/auth/me` | Profil aktualnego pracownika i uprawnienia, bez hasha hasła. |
| `POST /api/auth/logout` | Unieważnienie bieżącej sesji; HTTP 204. |

Dwa ostatnie endpointy wymagają `Authorization: Bearer <token>`. Sesja wygasa po 10 minutach bez autoryzowanych żądań lub maksymalnie po 12 godzinach. Każde poprawnie uwierzytelnione żądanie przedłuża czas bezczynności; klient nie powinien wysyłać żądań podtrzymujących sesję w tle bez aktywności użytkownika. Blokada konta, zmiana hasha hasła lub roli usuwa wszystkie jego sesje w bazie. Stare tokeny bez identyfikatora sesji są odrzucane. W przyszłości moduł pracowników powinien nadawać unikalny login bez `@` i białych znaków oraz hashować hasła bcrypt z kosztem 12 (limit 72 bajty UTF-8).

API nie przechowuje sesji w pamięci procesu. Dla wdrożenia produkcyjnego należy zapewnić HTTPS, ograniczenie liczby prób logowania i okresowe usuwanie wygasłych sesji. Przykładowe hasła z seeda nie są przeznaczone do produkcji.
