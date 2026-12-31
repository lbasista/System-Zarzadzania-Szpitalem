---
name: ZSZS
colors:
    bg-main: "#a0ced9"
    bg-canvas: "#a0ced9"
    bg-panel: "#e9f2f9"
    bg-card: "#fff7f8"
    primary: "#3a709c"
    primary-hover: "#366894"
    accent: "#6a0dad"
    accent-hover: "#53098a"
    accent-soft: "#efe3fa"
    text-main: "#2d2d29"
    text-muted: "#52606d"
    border: "#9ec0cc"
    pastel-green: "#d8eedb"
    pastel-red: "#f5d5d8"
    pastel-yellow: "#faf0ca"
    status-ok: "#1a6b31"
    status-no: "#b42318"
typography:
    font-sans: '"Segoe UI", system-ui, -apple-system, sans-serif'
    line-height: 1.5
    sizes:
        xs: "12px"
        sm: "13px"
        base: "14px"
        lg: "16px"
        xl: "20px"
shapes:
    radius-sm: "4px"
    radius-md: "6px"
    radius-login: "8px"
    radius-lg: "10px"
---

## Założenia

ZSZS (Zintegrowany System Zarządzania Szpitalem) to wewnętrzna aplikacja webowa dla personelu medycznego i administracyjnego. Interfejs ma być prosty, czytelny i funkcjonalny - bez dekoracyjnych efektów, cieni w celu ułatwienia korzystania z aplikacji. Źródłem zmiennych jest plik CSS `frontend/src/index.css`.

## Kolory

Wszystkie komponenty korzystają wyłącznie ze zmiennych CSS z części `:root`. Dzięki temu, nie trzeba za każdym razem wpisywac nowych wartość HEX i %.

- `colors.bg-main` / `colors.bg-canvas` (`--bg-main`, `--bg-canvas`): zewnętrzne tło aplikacji.
- `colors.bg-panel` (`--bg-panel`): główny obszar roboczy, pasek boczny, standardowe inputy i kafelki `.widget`.
- `colors.bg-card` (`--bg-card`): główne sekcje `.box` oraz pola `input` i `select` wewnątrz `.widget` i `.top-bar`.
- `colors.primary` / `colors.primary-hover` (`--primary`, `--primary-hover`): przyciski główne, logo w sidebarze, aktywna zakładka nawigacji. Kontrast z tekstem `--bg-panel` wynosi min. `4.66:1`, czego wymaga norma dostępności WCAG AA.
- `colors.accent` / `colors.accent-soft` (`--accent`, `--accent-soft`): obramowanie fokusu na polach formularza oraz podświetlenie zaznaczonego wiersza w tabeli (`.department-selected`).
- `colors.text-main` / `colors.text-muted` (`--text-main`, `--text-muted`): treść główna oraz etykiety pomocnicze, placeholdery i nieaktywne ikony.
- `colors.border` (`--border-color`): obramowania `.box`, tabel i pól formularza.
- `colors.pastel-green` + `colors.status-ok` (`--pastel-green`, `--status-ok`): status otwarty oraz pozytywne akcje potwierdzenia.
- `colors.pastel-red` + `colors.status-no` (`--pastel-red`, `--status-no`): status wstrzymany, komunikaty błędów oraz akcje odrzucenia.
- `colors.pastel-yellow` (`--pastel-yellow`): stany oczekujące i ostrzeżenia.

## Typografia

- Rodzina fontów: `"Segoe UI", system-ui, -apple-system, sans-serif`, interlinia `1.5`.
- `12px`: etykiety pomocnicze, tooltipy, awatar użytkownika, przyciski w nagłówkach widgetów.
- `13px`: logo `ZSZS`, kompaktowe metadane w widgetach.
- `14px`: tekst bazowy, tabele, przyciski i pola formularza.
- `16px`: nagłówki paneli i sekcji (`h3`).
- `20px`: główne tytuły widoków (`h2`).

## Wygląd i układ

- Układ aplikacji opiera się na stałym pasku bocznym (`64px`, `.sidebar`) oraz głównym kontenerze `.main-area` z górnym paskiem `.top-bar` i przewijanym obszarem roboczym `.workspace`.
- Widoki z listą i szczegółami korzystają z dwukolumnowego grida `.dashboard-grid.departments-grid` (`3fr` lista po lewej, `2fr` panel szczegółów po prawej, poniżej `850px` przechodzi w jedną kolumnę).
- Wewnątrz prawego panelu szczegóły układane są w dwukolumnową siatkę `.widget-grid` (`gap: 10px`, poniżej `1100px` jedna kolumna).

## Głębokość Interfejsu

Interfejs jest całkowicie płaski. Hierarchia budowana wyłącznie przez trzy odcienie tła (`--bg-canvas` → `--bg-panel` → `--bg-card`) oraz cienkie obramowanie `1px solid var(--border-color)` na głównych sekcjach `.box`. Kafelki `.widget` wewnątrz `.box` odróżniają się samym tłem `--bg-panel`, bez własnej ramki.

## Kształty

- `10px` (`--radius-lg`): główne kontenery zewnętrzne.
- `8px`: karta logowania.
- `6px` (`--radius-md`): sekcje `.box`, przyciski, pola `input` i `select`, statusy `.department-status` oraz kafelki `.widget`.
- `4px`: tooltipy w pasku bocznym.

## Komponenty

- **Przyciski:** domyślnie niebieskie, pełna szerokość lub równy podział w `.widget-actions`. Akcje zatwierdzenia oraz odrzucenia używają klas `.btn-ok` i `.btn-no`.
- **Tabele:** zaznaczony wiersz ma tło `--accent-soft`, a najechanie kursorem zmienia tło na jasny `--bg-panel` bez odwracania koloru tekstu.
- **Widgety:** domyślnie pokazują zwięzły podgląd danych z ikonami z biblioteki `lucide-react` (`14-18px`). Formularz edycji otwiera się dopiero po kliknięciu akcji i rozszerza kafelek przez `.widget-wide`.
- **Formularze:** pola ze stałym zestawem podpowiedzi i możliwością własnego wpisu (diety, stan zdrowia) używają natywnego `<datalist>`.

## Zalecenia i czego unikać

- **Robimy:** trzymaj kontrast każdego tekstu (włącznie z placeholderami i przyciskami statusowymi) na poziomie min. `4.5:1`.
- **Robimy:** używaj wyłącznie ikon z pakietu `lucide-react` i konkretnych etykiet przycisków (`Przyjmij pacjenta`, `Wystaw wypis`, `Przenieś`). Emotikony również nie będą pasować do projektu.
- **Robimy:** ukrywaj tooltipy przez `display: none` (a nie `opacity: 0`), żeby nie powodowały przelewania kontenera.
- **Unikamy:** nie zagnieżdżaj kolejnych obramowanych kart w środku `.box` i nie dodawaj `box-shadow`.
- **Unikamy:** nie wpisuj na sztywno kolorów w komponentach JSX, jeśli odpowiadają im zmienne z `:root`.
