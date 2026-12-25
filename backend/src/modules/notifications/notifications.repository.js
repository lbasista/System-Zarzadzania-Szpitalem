const badania = `FROM zlecenie_badania z JOIN karta_pobytu k ON k.id = z.karta_pobytu_id
    JOIN lozko l ON l.id = k.lozko_id JOIN sala s ON s.id = l.sala_id`;

export async function alertyKrytyczne(klient, autor, oddzial) {
    const wynik = await klient.query(
        `SELECT z.id, z.karta_pobytu_id, z.typ_badania, z.data_alertu AS data
         ${badania} WHERE k.lekarz_id = $1 AND s.oddzial_id = $2 AND z.czy_krytyczny
         AND z.wynik IS NOT NULL AND z.data_odczytu_alertu IS NULL ORDER BY z.id DESC`,
        [autor, oddzial],
    );
    return wynik.rows;
}

export async function potwierdzAlert(klient, id, autor, oddzial) {
    const wynik = await klient.query(
        `UPDATE zlecenie_badania z SET data_odczytu_alertu = COALESCE(z.data_odczytu_alertu, LOCALTIMESTAMP)
         FROM karta_pobytu k JOIN lozko l ON l.id = k.lozko_id JOIN sala s ON s.id = l.sala_id
         WHERE z.id = $1 AND z.karta_pobytu_id = k.id AND k.lekarz_id = $2 AND s.oddzial_id = $3
         AND z.czy_krytyczny AND z.wynik IS NOT NULL
         RETURNING z.id, z.data_odczytu_alertu`,
        [id, autor, oddzial],
    );
    return wynik.rows[0];
}

export async function przyjeciaCito(klient, oddzial) {
    const wynik = await klient.query(
        `SELECT k.id, k.data_przyjecia AS data, l.id AS lozko_id, s.id AS sala_id
         FROM karta_pobytu k JOIN lozko l ON l.id = k.lozko_id JOIN sala s ON s.id = l.sala_id
         WHERE s.oddzial_id = $1 AND k.tryb_przyjecia = 'CITO' AND k.data_wypisu IS NULL ORDER BY k.id DESC`,
        [oddzial],
    );
    return wynik.rows;
}

export async function dezynfekcja(klient, oddzial, zakonczona) {
    const wynik = await klient.query(
        `SELECT l.id, l.numer AS lozko_numer, s.id AS sala_id, s.numer AS sala_numer
         FROM lozko l JOIN sala s ON s.id = l.sala_id
         WHERE s.oddzial_id = $1 AND l.status = 'Do_Dezynfekcji' AND l.dezynfekcja_zakonczona = $2
         AND NOT s.wylaczona_z_uzytku ORDER BY l.id`,
        [oddzial, zakonczona],
    );
    return wynik.rows;
}

export async function lekiDoOdbioru(klient, oddzial) {
    const wynik = await klient.query(
        `SELECT z.id, l.nazwa, z.ilosc, z.data_zamowienia AS data
         FROM zamowienie_leku z JOIN lek_oddzialowy l ON l.id = z.lek_id
         WHERE l.oddzial_id = $1 AND z.status = 'Do_odbioru' ORDER BY z.id DESC`,
        [oddzial],
    );
    return wynik.rows;
}

export async function niskiStanLekow(klient, oddzial) {
    const wynik = await klient.query(
        `SELECT id, nazwa, ilosc_na_stanie, prog_minimalny FROM lek_oddzialowy
         WHERE oddzial_id = $1 AND ilosc_na_stanie < prog_minimalny ORDER BY id`,
        [oddzial],
    );
    return wynik.rows;
}

export async function transporty(klient, autor) {
    const wynik = await klient.query(
        `SELECT id, typ AS typ_zlecenia, priorytet_cito, data_zlecenia AS data
         FROM zlecenie_logistyczne WHERE sanitariusz_id = $1 AND status = 'Zamowiony'
         ORDER BY priorytet_cito DESC, id DESC`,
        [autor],
    );
    return wynik.rows;
}

export async function opoznioneTransporty(klient, oddzial) {
    const wynik = await klient.query(
        `SELECT z.id, z.typ AS typ_zlecenia, z.data_zlecenia AS data
         FROM zlecenie_logistyczne z JOIN karta_pobytu k ON k.id = z.karta_pobytu_id
         JOIN lozko l ON l.id = k.lozko_id JOIN sala s ON s.id = l.sala_id
         WHERE s.oddzial_id = $1 AND z.priorytet_cito AND z.status = 'Zamowiony'
         AND z.data_zlecenia <= LOCALTIMESTAMP - INTERVAL '5 minutes' ORDER BY z.data_zlecenia`,
        [oddzial],
    );
    return wynik.rows;
}
