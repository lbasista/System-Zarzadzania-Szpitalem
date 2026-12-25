const kolumny = "z.id, z.opis, z.lokalizacja, z.status, z.data_zgloszenia, z.pracownik_id";
const widok = "SELECT " + kolumny + ", p.oddzial_id FROM zgloszenie_awarii z JOIN pracownik p ON p.id = z.pracownik_id";
const zakres = "($1::boolean OR p.oddzial_id = $2::bigint OR z.pracownik_id = $3::bigint)";

export async function pobierzZgloszenia(klient, dostep, status) {
    const wynik = await klient.query(
        widok + " WHERE " + zakres + " AND ($4::text IS NULL OR z.status = $4) ORDER BY z.data_zgloszenia DESC, z.id DESC",
        [...dostep, status],
    );
    return wynik.rows;
}

export async function znajdzZgloszenie(klient, id, dostep) {
    const wynik = await klient.query(
        widok + " WHERE " + zakres + " AND z.id = $4", [...dostep, id],
    );
    return wynik.rows[0];
}

export async function dodajZgloszenie(klient, dane, autor) {
    const wynik = await klient.query(
        `INSERT INTO zgloszenie_awarii (opis, lokalizacja, status, pracownik_id)
         VALUES ($1, $2, 'Zgloszona', $3) RETURNING id`,
        [dane.opis, dane.lokalizacja, autor],
    );
    return wynik.rows[0].id;
}

export async function ustawStatus(klient, id, aktualny, nowy) {
    const wynik = await klient.query(
        "UPDATE zgloszenie_awarii SET status = $3 WHERE id = $1 AND status = $2 RETURNING id",
        [id, aktualny, nowy],
    );
    return wynik.rows[0];
}
