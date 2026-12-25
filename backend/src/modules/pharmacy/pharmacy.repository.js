const kolumny = "id, nazwa, kod_atc, ilosc_na_stanie, prog_minimalny, oddzial_id";
const zamowienia = `SELECT z.id, z.lek_id, z.ilosc, z.status, z.data_zamowienia,
    z.data_odbioru, z.pracownik_id, l.nazwa, l.kod_atc, l.oddzial_id
    FROM zamowienie_leku z JOIN lek_oddzialowy l ON l.id = z.lek_id`;

export async function pobierzLeki(klient, oddzial, tylkoNiskiStan = false) {
    const wynik = await klient.query(
        "SELECT " + kolumny + ", ilosc_na_stanie < prog_minimalny AS niski_stan" +
        " FROM lek_oddzialowy WHERE oddzial_id = $1 AND (NOT $2::boolean OR ilosc_na_stanie < prog_minimalny) ORDER BY nazwa, id",
        [oddzial, tylkoNiskiStan],
    );
    return wynik.rows;
}

export async function znajdzLek(klient, id, oddzial, blokada = false) {
    const wynik = await klient.query(
        "SELECT " + kolumny + " FROM lek_oddzialowy WHERE id = $1 AND oddzial_id = $2" +
        (blokada ? " FOR UPDATE" : ""), [id, oddzial],
    );
    return wynik.rows[0];
}

export async function zmienStan(klient, id, oddzial, zmiana) {
    const wynik = await klient.query(
        "UPDATE lek_oddzialowy SET ilosc_na_stanie = ilosc_na_stanie + $3 WHERE id = $1 AND oddzial_id = $2" +
        " AND ilosc_na_stanie::bigint + $3::bigint BETWEEN 0 AND 2147483647 RETURNING " +
        kolumny + ", ilosc_na_stanie < prog_minimalny AS niski_stan",
        [id, oddzial, zmiana],
    );
    return wynik.rows[0];
}

export async function pobierzZamowienia(klient, oddzial, tylkoDoOdbioru) {
    const wynik = await klient.query(zamowienia +
        " WHERE l.oddzial_id = $1 AND (NOT $2::boolean OR z.status = 'Do_odbioru') ORDER BY z.id DESC",
        [oddzial, tylkoDoOdbioru],
    );
    return wynik.rows;
}

export async function dodajZamowienie(klient, lek, ilosc, autor) {
    // Symulator apteki od razu potwierdza przygotowanie zamowienia.
    const wynik = await klient.query(
        "INSERT INTO zamowienie_leku (lek_id, ilosc, pracownik_id, status) VALUES ($1, $2, $3, 'Do_odbioru') RETURNING *",
        [lek, ilosc, autor],
    );
    return wynik.rows[0];
}

export async function znajdzZamowienie(klient, id, oddzial) {
    const wynik = await klient.query(zamowienia +
        " WHERE z.id = $1 AND l.oddzial_id = $2 FOR UPDATE OF z, l", [id, oddzial]);
    return wynik.rows[0];
}

export async function potwierdzOdbior(klient, id, autor) {
    const wynik = await klient.query(
        "UPDATE zamowienie_leku SET status = 'Odebrane', data_odbioru = LOCALTIMESTAMP, odbiorca_id = $2" +
        " WHERE id = $1 AND status = 'Do_odbioru' RETURNING *", [id, autor],
    );
    return wynik.rows[0];
}
