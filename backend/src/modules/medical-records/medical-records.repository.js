const widok = `SELECT w.*, k.pacjent_id, s.oddzial_id
    FROM wpis_medyczny w JOIN karta_pobytu k ON k.id = w.karta_pobytu_id
    JOIN lozko l ON l.id = k.lozko_id JOIN sala s ON s.id = l.sala_id`;

export async function pobierzWpisy(klient, oddzial, filtr) {
    const wynik = await klient.query(
        widok + ` WHERE s.oddzial_id = $1 AND w.karta_pobytu_id = $2
          AND ($3::text IS NULL OR w.typ = $3) ORDER BY w.data_czas DESC, w.id DESC`,
        [oddzial, filtr.karta_pobytu_id, filtr.typ],
    );
    return wynik.rows;
}

export async function znajdzWpis(klient, id, oddzial) {
    const wynik = await klient.query(widok + " WHERE w.id = $1 AND s.oddzial_id = $2", [id, oddzial]);
    return wynik.rows[0];
}

export async function dodajWpis(klient, dane, status, autor) {
    const wynik = await klient.query(
        "INSERT INTO wpis_medyczny (karta_pobytu_id, pracownik_id, typ, tresc, status) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        [dane.karta_pobytu_id, autor, dane.typ, dane.tresc, status],
    );
    return wynik.rows[0].id;
}

export async function edytujWpis(klient, id, tresc, status) {
    await klient.query(
        "UPDATE wpis_medyczny SET tresc = $2, status = $3, data_aktualizacji = LOCALTIMESTAMP WHERE id = $1",
        [id, tresc, status],
    );
}

export async function ustawStatus(klient, id, status) {
    await klient.query("UPDATE wpis_medyczny SET status = $2, data_aktualizacji = LOCALTIMESTAMP WHERE id = $1", [id, status]);
}
