const lozka = `SELECT o.id AS oddzial_id, o.nazwa, o.przyjecia_wstrzymane,
    count(l.id)::integer AS lozka_razem,
    count(l.id) FILTER (WHERE l.status <> 'Wylaczone' AND NOT s.wylaczona_z_uzytku)::integer AS lozka_czynne,
    count(l.id) FILTER (WHERE l.status = 'Zajete' AND NOT s.wylaczona_z_uzytku)::integer AS lozka_zajete,
    count(l.id) FILTER (WHERE l.status = 'Wolne' AND NOT s.wylaczona_z_uzytku AND NOT o.przyjecia_wstrzymane)::integer AS lozka_dostepne,
    count(l.id) FILTER (WHERE l.status = 'Do_Dezynfekcji' AND NOT s.wylaczona_z_uzytku)::integer AS lozka_do_dezynfekcji
    FROM oddzial o LEFT JOIN sala s ON s.oddzial_id = o.id LEFT JOIN lozko l ON l.sala_id = s.id
    WHERE ($1::bigint IS NULL OR o.id = $1) GROUP BY o.id`;
const oblozenie = "round(100.0 * l.lozka_zajete / NULLIF(l.lozka_czynne, 0), 1)::float8 AS oblozenie_procent";
const oddzialPobytu = "JOIN lozko b ON b.id = k.lozko_id JOIN sala s ON s.id = b.sala_id";

export async function pobierzOblozenie(klient, oddzial) {
    const wynik = await klient.query(
        `WITH lozka AS (${lozka}) SELECT l.*, ${oblozenie} FROM lozka l ORDER BY l.oddzial_id`,
        [oddzial],
    );
    return wynik.rows;
}

export async function pobierzStatystyki(klient) {
    const wynik = await klient.query(
        `WITH lozka AS (${lozka}), pobyty AS (
            SELECT s.oddzial_id, count(*)::integer AS pobyty,
                count(*) FILTER (WHERE k.data_wypisu IS NULL)::integer AS aktywne_pobyty,
                count(*) FILTER (WHERE k.data_wypisu IS NOT NULL)::integer AS zakonczone_pobyty
            FROM karta_pobytu k ${oddzialPobytu} GROUP BY s.oddzial_id
        ), badania AS (
            SELECT s.oddzial_id, count(*)::integer AS badania,
                count(*) FILTER (WHERE z.wynik IS NOT NULL)::integer AS badania_z_wynikiem
            FROM zlecenie_badania z JOIN karta_pobytu k ON k.id = z.karta_pobytu_id
            ${oddzialPobytu} GROUP BY s.oddzial_id
        ), zabiegi AS (
            SELECT s.oddzial_id, count(*)::integer AS zabiegi
            FROM zabieg_operacyjny z JOIN karta_pobytu k ON k.id = z.karta_pobytu_id
            ${oddzialPobytu} GROUP BY s.oddzial_id
        ), odmowy AS (
            SELECT (szczegoly::jsonb->>'oddzial_id')::bigint AS oddzial_id,
                count(*)::integer AS odrzucone_proby,
                count(DISTINCT szczegoly::jsonb->>'pacjent_id')::integer AS pacjenci_z_odmowa
            FROM log_audytowy WHERE akcja = 'ODRZUCENIE_PRZYJECIA' GROUP BY 1
        ), koszty AS (
            SELECT oddzial_id, count(*)::integer AS liczba_kosztow, sum(kwota) AS koszt_pln
            FROM koszt_oddzialu GROUP BY oddzial_id
        )
        SELECT l.*, ${oblozenie},
            COALESCE(p.pobyty, 0) AS pobyty, COALESCE(p.aktywne_pobyty, 0) AS aktywne_pobyty,
            COALESCE(p.zakonczone_pobyty, 0) AS zakonczone_pobyty, COALESCE(b.badania, 0) AS badania,
            COALESCE(b.badania_z_wynikiem, 0) AS badania_z_wynikiem, COALESCE(z.zabiegi, 0) AS zabiegi,
            COALESCE(r.odrzucone_proby, 0) AS odrzucone_proby, COALESCE(r.pacjenci_z_odmowa, 0) AS pacjenci_z_odmowa,
            COALESCE(k.liczba_kosztow, 0) AS liczba_kosztow, COALESCE(k.koszt_pln, 0.00)::text AS koszt_pln
        FROM lozka l LEFT JOIN pobyty p USING (oddzial_id) LEFT JOIN badania b USING (oddzial_id)
        LEFT JOIN zabiegi z USING (oddzial_id) LEFT JOIN odmowy r USING (oddzial_id)
        LEFT JOIN koszty k USING (oddzial_id) ORDER BY l.oddzial_id`,
        [null],
    );
    return wynik.rows;
}

export async function dodajKoszt(klient, dane, autor) {
    const wynik = await klient.query(
        `INSERT INTO koszt_oddzialu (oddzial_id, kwota, opis, pracownik_id)
         SELECT id, $2::numeric, $3, $4 FROM oddzial WHERE id = $1
         RETURNING id, oddzial_id, kwota::text, opis, data_kosztu::text, pracownik_id`,
        [dane.oddzial_id, dane.kwota, dane.opis, autor],
    );
    return wynik.rows[0];
}
