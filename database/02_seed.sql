BEGIN;
SET LOCAL search_path TO zszs, public;

-- Zabezpieczenie przed wstawieniem danych do niepustych tabel
DO $$
DECLARE t text; zajeta boolean;
BEGIN
    FOREACH t IN ARRAY ARRAY['oddzial','sala','lozko','pracownik','pacjent',
        'karta_pobytu','zlecenie_badania','zabieg_operacyjny','zlecenie_logistyczne',
        'zgloszenie_awarii','lek_oddzialowy','grafik_dyzurow','log_audytowy']
    LOOP
        EXECUTE format('LOCK TABLE zszs.%I IN SHARE ROW EXCLUSIVE MODE', t);
        EXECUTE format('SELECT EXISTS (SELECT 1 FROM zszs.%I)', t) INTO zajeta;
        IF zajeta THEN
            RAISE EXCEPTION 'Seed wymaga pustych tabel; tabela % zawiera dane.', t;
        END IF;
    END LOOP;
END $$;

-- Dane tabeli oddzial
INSERT INTO oddzial (id, nazwa, przyjecia_wstrzymane) VALUES
(1, 'Chirurgia', false),
(2, 'Choroby wewnetrzne', false),
(3, 'Ortopedia', true);

-- Dane tabeli sala
INSERT INTO sala (id, numer, typ_sali, wylaczona_z_uzytku, oddzial_id) VALUES
(1, '101', 'Chorych', false, 1),
(2, '102', 'Chorych', false, 1),
(3, 'R01', 'Pooperacyjna', false, 1),
(4, '201', 'Chorych', false, 2),
(5, '202', 'Chorych', false, 2),
(6, '301', 'Chorych', false, 3),
(7, '302', 'Chorych', true, 3);

-- Dane tabeli lozko
INSERT INTO lozko (id, numer, status, sala_id) VALUES
(1, '1', 'Zajete', 1), (2, '2', 'Zajete', 1),
(3, '1', 'Do_Dezynfekcji', 2), (4, '2', 'Wolne', 2),
(5, '1', 'Wolne', 3), (6, '2', 'Wolne', 3),
(7, '1', 'Zajete', 4), (8, '2', 'Zajete', 4),
(9, '1', 'Wolne', 5), (10, '2', 'Wolne', 5),
(11, '1', 'Zajete', 6), (12, '2', 'Wolne', 6),
(13, '1', 'Wylaczone', 7), (14, '2', 'Wylaczone', 7);

-- Dane tabeli pracownik (tylko demo; haslo testowe: haslo123)
INSERT INTO pracownik (id, imie, nazwisko, email, haslo_hash, aktywny, rola, nr_pwz, oddzial_id) VALUES
(1, 'Adam', 'Demo', 'dyrektor@zszs.pl', '$2b$12$/FjbxNtve9dYvrrsuI5chuU8BQIlAuVjbKJHg8DLsJV0uWrKLv1ay', true, 'Dyrektor', NULL, 1),
(2, 'Anna', 'Demo', 'lekarz1@zszs.pl', '$2b$12$9J42D6cWrJaswTsm15ih2uS1pESwHNkD/ul/ge7TWjCqWbWC9NqMi', true, 'Lekarz', 'DEMO-PWZ-02', 1),
(3, 'Piotr', 'Demo', 'ordynator1@zszs.pl', '$2b$12$sek4HtInucaLNTe3pwNU/etWgvXIj9ib4baQTjyi5nPRObKr46jA6', true, 'Ordynator', 'DEMO-PWZ-03', 1),
(4, 'Maria', 'Demo', 'pielegniarka1@zszs.pl', '$2b$12$4PsNjRtx0aFh5J7k5tXVnO1eALtmO8mw1FWSDg1bhokvQYZbvOb46', true, 'Pielegniarka', NULL, 1),
(5, 'Ewa', 'Demo', 'oddzialowa1@zszs.pl', '$2b$12$7eoUNzGsgSeop.YZ37cIK.4yryX8pb1W2H/HM6FP14i9PQMBpQCoa', true, 'Oddzialowa', NULL, 2),
(6, 'Jan', 'Demo', 'sanitariusz1@zszs.pl', '$2b$12$YOSr/wMIcXQ0jklFPvieCezRIViqv1ZBda3qOym8QY8hKvJqIT7W6', true, 'Sanitariusz', NULL, 1),
(7, 'Tomasz', 'Demo', 'lekarz2@zszs.pl', '$2b$12$MHChidfgvLNeo685BAXF2.MjpSiqBjCndprEktVfjJhGvp8QC5UJO', true, 'Lekarz', 'DEMO-PWZ-07', 2),
(8, 'Zofia', 'Demo', 'ordynator2@zszs.pl', '$2b$12$Hmk2aKKEDk/4xX3zGGb6Ce1w4FzThFaA5zEEZK2T2.kIEP0lgj30C', true, 'Ordynator', 'DEMO-PWZ-08', 2),
(9, 'Ola', 'Demo', 'pielegniarka2@zszs.pl', '$2b$12$yizE.KsOPscbBlSvG3AGieOtJs2KhND/zoqtzon1wJfRAztqlxsZa', true, 'Pielegniarka', NULL, 2),
(10, 'Pawel', 'Demo', 'sanitariusz2@zszs.pl', '$2b$12$ulUXDnrT4P9r6vVVJFtkp.0NCVXCV3w.5V4TKZ60mvqXGOFCgH4iC', false, 'Sanitariusz', NULL, 2),
(11, 'Katarzyna', 'Demo', 'lekarz3@zszs.pl', '$2b$12$eXVmUEAToLdlHHiody6yE.bEfmGYVyYZMSF44h9ays9ZGYzKsuYzO', true, 'Lekarz', 'DEMO-PWZ-11', 3),
(12, 'Marek', 'Demo', 'ordynator3@zszs.pl', '$2b$12$9KU9xQVdXDuGSRumdhr5e.lZLX53..r0sB/LElYMXnrbACbsdnVNq', true, 'Ordynator', 'DEMO-PWZ-12', 3),
(13, 'Iga', 'Demo', 'pielegniarka3@zszs.pl', '$2b$12$NxKgyYzILfJDjLZQxXoqFOzkEmsz6L4YSwKSKhyXxTqL5VEQooi7y', true, 'Pielegniarka', NULL, 3),
(14, 'Robert', 'Demo', 'sanitariusz3@zszs.pl', '$2b$12$MLAJV2QwCmOcQUFLm9U2ru4YVlHA/XRHr4OrSZfOKGlsxLT9aGHc.', true, 'Sanitariusz', NULL, 3),
(15, 'Natalia', 'Demo', 'oddzialowa2@zszs.pl', '$2b$12$if8WuUm7vg4p7jPH5XtSEeWMSx7uXKwn0UWK9HgOPqiRqYRuVVSnm', true, 'Oddzialowa', NULL, 3);

-- Dane tabeli pacjent
INSERT INTO pacjent (id, pesel, imie, nazwisko, dieta) VALUES
(1, '00000000001', 'Aleksander', 'Testowy', 'Lekkostrawna'),
(2, '00000000002', 'Julia', 'Testowa', 'Podstawowa'),
(3, '00000000003', 'Michal', 'Testowy', 'Lekkostrawna'),
(4, '00000000004', 'Karolina', 'Testowa', 'Cukrzycowa'),
(5, '00000000005', 'Jakub', 'Testowy', 'Niskosodowa'),
(6, '00000000006', 'Alicja', 'Testowa', NULL),
(7, '00000000007', 'Filip', 'Testowy', NULL);

-- Dane tabeli karta_pobytu
INSERT INTO karta_pobytu (id, data_przyjecia, data_wypisu, tryb_przyjecia, stan_zdrowia,
    wypis_zatwierdzony, pacjent_id, lekarz_id, lozko_id) VALUES
(1, CURRENT_DATE - INTERVAL '2 days' + INTERVAL '9 hours', NULL, 'SOR', 'Stabilny', false, 1, 2, 1),
(2, CURRENT_DATE - INTERVAL '1 day' + INTERVAL '8 hours', NULL, 'Planowy_Zabieg', 'Stabilny', false, 2, 2, 2),
(3, CURRENT_DATE - INTERVAL '5 days' + INTERVAL '10 hours', CURRENT_DATE - INTERVAL '1 day' + INTERVAL '11 hours', 'Skierowanie', 'Dobry', true, 3, 3, 3),
(4, CURRENT_DATE - INTERVAL '1 day' + INTERVAL '12 hours', NULL, 'CITO', 'Wymaga obserwacji', false, 4, 7, 7),
(5, CURRENT_DATE - INTERVAL '3 days' + INTERVAL '7 hours', NULL, 'Skierowanie', 'Stabilny', false, 5, 7, 8),
(6, CURRENT_DATE - INTERVAL '2 days' + INTERVAL '14 hours', NULL, 'SOR', 'Stabilny', false, 6, 11, 11);

-- Dane tabeli zlecenie_badania
INSERT INTO zlecenie_badania (id, typ_badania, material_pobrany, wynik, czy_krytyczny, karta_pobytu_id, lekarz_id) VALUES
(1, 'Morfologia', true, 'Wynik demonstracyjny w normie', false, 1, 2),
(2, 'CRP', true, 'Wynik demonstracyjny: podwyzszony', false, 1, 2),
(3, 'Elektrolity', false, NULL, false, 2, 2),
(4, 'Morfologia', true, 'Wynik demonstracyjny w normie', false, 3, 3),
(5, 'Glukoza', true, 'Wynik demonstracyjny krytyczny', true, 4, 7),
(6, 'Kreatynina', false, NULL, false, 5, 7),
(7, 'RTG', true, 'Opis demonstracyjny', false, 6, 11),
(8, 'Morfologia', false, NULL, false, 6, 11);

-- Dane tabeli zabieg_operacyjny
INSERT INTO zabieg_operacyjny (id, nazwa_procedury, termin, wymaga_sali_r,
    sala_r_zaakceptowana, karta_pobytu_id, ordynator_id) VALUES
(1, 'Zabieg chirurgiczny A - demo', CURRENT_DATE + INTERVAL '1 day 9 hours', true, true, 1, 3),
(2, 'Zabieg chirurgiczny B - demo', CURRENT_DATE + INTERVAL '2 days 11 hours', true, false, 2, 3),
(3, 'Zabieg ortopedyczny - demo', CURRENT_DATE + INTERVAL '3 days 10 hours', false, false, 6, 12);

-- Dane tabeli zlecenie_logistyczne
INSERT INTO zlecenie_logistyczne (id, typ, status, priorytet_cito, sanitariusz_id, zlecenie_badania_id) VALUES
(1, 'Transport materialu', 'Zrealizowany', false, 6, 1),
(2, 'Transport materialu', 'Zrealizowany', false, 6, 2),
(3, 'Transport materialu', 'Zamowiony', false, 6, 3),
(4, 'Transport pacjenta', 'W_Drodze', true, 6, 5),
(5, 'Transport pacjenta', 'Zrealizowany', false, 14, 7);

-- Dane tabeli zgloszenie_awarii
INSERT INTO zgloszenie_awarii (id, opis, lokalizacja, status, data_zgloszenia, pracownik_id) VALUES
(1, 'Uszkodzony przycisk przywolawczy - demo', 'Chirurgia / 102', 'Zgloszona', LOCALTIMESTAMP - INTERVAL '2 hours', 4),
(2, 'Uszkodzone oswietlenie - demo', 'Ortopedia / 302', 'W realizacji', LOCALTIMESTAMP - INTERVAL '1 day', 14),
(3, 'Usterka klamki - demo', 'Choroby wewnetrzne / 202', 'Zakonczona', LOCALTIMESTAMP - INTERVAL '3 days', 9);

-- Dane tabeli lek_oddzialowy
INSERT INTO lek_oddzialowy (id, nazwa, kod_atc, ilosc_na_stanie, oddzial_id) VALUES
(1, 'Paracetamol', 'N02BE01', 120, 1),
(2, 'Ibuprofen', 'M01AE01', 60, 1),
(3, 'Paracetamol', 'N02BE01', 90, 2),
(4, 'Metformina', 'A10BA02', 40, 2),
(5, 'Ibuprofen', 'M01AE01', 0, 3),
(6, 'Paracetamol', 'N02BE01', 50, 3);

-- Dane tabeli grafik_dyzurow
INSERT INTO grafik_dyzurow (id, data_od, data_do, pracownik_id) VALUES
(1, CURRENT_DATE + INTERVAL '7 hours', CURRENT_DATE + INTERVAL '15 hours', 2),
(2, CURRENT_DATE + INTERVAL '7 hours', CURRENT_DATE + INTERVAL '15 hours', 4),
(3, CURRENT_DATE + INTERVAL '7 hours', CURRENT_DATE + INTERVAL '15 hours', 6),
(4, CURRENT_DATE + INTERVAL '15 hours', CURRENT_DATE + INTERVAL '23 hours', 3),
(5, CURRENT_DATE + INTERVAL '7 hours', CURRENT_DATE + INTERVAL '15 hours', 7),
(6, CURRENT_DATE + INTERVAL '7 hours', CURRENT_DATE + INTERVAL '15 hours', 9),
(7, CURRENT_DATE + INTERVAL '7 hours', CURRENT_DATE + INTERVAL '15 hours', 11),
(8, CURRENT_DATE + INTERVAL '7 hours', CURRENT_DATE + INTERVAL '15 hours', 14),
(9, CURRENT_DATE + INTERVAL '1 day 7 hours', CURRENT_DATE + INTERVAL '1 day 15 hours', 2);

-- Dane tabeli log_audytowy
INSERT INTO log_audytowy (id, data_czas, akcja, szczegoly, pracownik_id) VALUES
(1, LOCALTIMESTAMP - INTERVAL '2 hours', 'LOGOWANIE', 'Logowanie demonstracyjne', 2),
(2, LOCALTIMESTAMP - INTERVAL '100 minutes', 'ODCZYT_KARTY', 'Karta pobytu ID=1', 2),
(3, LOCALTIMESTAMP - INTERVAL '80 minutes', 'ZLECENIE_BADANIA', 'Badanie ID=1', 2),
(4, LOCALTIMESTAMP - INTERVAL '60 minutes', 'AKTUALIZACJA_LOZKA', 'Lozko ID=1', 4),
(5, LOCALTIMESTAMP - INTERVAL '40 minutes', 'ODCZYT_WYNIKU', 'Badanie ID=5', 7),
(6, LOCALTIMESTAMP - INTERVAL '20 minutes', 'ZGLOSZENIE_AWARII', 'Awaria ID=2', 14),
(7, LOCALTIMESTAMP - INTERVAL '10 minutes', 'RAPORT', 'Raport demonstracyjny', 1);

-- Ustawienie licznikow identyfikatorow
DO $$
DECLARE t text; next_id bigint;
BEGIN
    FOREACH t IN ARRAY ARRAY['oddzial','sala','lozko','pracownik','pacjent',
        'karta_pobytu','zlecenie_badania','zabieg_operacyjny','zlecenie_logistyczne',
        'zgloszenie_awarii','lek_oddzialowy','grafik_dyzurow','log_audytowy']
    LOOP
        EXECUTE format('SELECT COALESCE(MAX(id), 0) + 1 FROM zszs.%I', t) INTO next_id;
        EXECUTE format('ALTER TABLE zszs.%I ALTER COLUMN id RESTART WITH %s', t, next_id);
    END LOOP;
END $$;
COMMIT;
