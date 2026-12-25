const widok = `SELECT a.id, a.data_czas, a.akcja, a.szczegoly, a.pracownik_id,
    p.imie, p.nazwisko FROM log_audytowy a JOIN pracownik p ON p.id = a.pracownik_id`;

export async function pobierzWpisy(klient, filtr) {
    const wynik = await klient.query(
        widok + ` WHERE ($1::bigint IS NULL OR a.pracownik_id = $1)
          AND ($2::text IS NULL OR a.akcja = $2)
          AND ($3::date IS NULL OR a.data_czas >= $3::date)
          AND ($4::date IS NULL OR a.data_czas < $4::date + INTERVAL '1 day')
          AND ($5::bigint IS NULL OR a.id < $5)
          ORDER BY a.id DESC LIMIT $6`,
        [filtr.pracownik_id, filtr.akcja, filtr.data_od, filtr.data_do, filtr.przed_id, filtr.limit],
    );
    return wynik.rows;
}

export async function znajdzWpis(klient, id) {
    const wynik = await klient.query(widok + " WHERE a.id = $1", [id]);
    return wynik.rows[0];
}
