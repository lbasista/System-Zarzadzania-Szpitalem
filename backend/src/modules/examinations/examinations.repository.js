const widok = `SELECT z.id, z.typ_badania, z.material_pobrany, z.wynik, z.czy_krytyczny,
    z.karta_pobytu_id, z.lekarz_id, k.pacjent_id, s.oddzial_id
    FROM zlecenie_badania z JOIN karta_pobytu k ON k.id = z.karta_pobytu_id
    JOIN lozko l ON l.id = k.lozko_id JOIN sala s ON s.id = l.sala_id`;

export async function pobierzBadania(klient, oddzial, filtr) {
    const wynik = await klient.query(
        widok + ` WHERE s.oddzial_id = $1
          AND ($2::bigint IS NULL OR z.karta_pobytu_id = $2)
          AND ($3::boolean IS NULL OR z.czy_krytyczny = $3)
          ORDER BY z.id DESC`,
        [oddzial, filtr.karta_pobytu_id, filtr.czy_krytyczny],
    );
    return wynik.rows;
}

export async function znajdzBadanie(klient, id, oddzial) {
    const wynik = await klient.query(
        widok + " WHERE z.id = $1 AND s.oddzial_id = $2", [id, oddzial],
    );
    return wynik.rows[0];
}

export async function dodajBadanie(klient, dane, lekarz) {
    const wynik = await klient.query(
        `INSERT INTO zlecenie_badania (typ_badania, karta_pobytu_id, lekarz_id)
         VALUES ($1, $2, $3) RETURNING id`,
        [dane.typ_badania, dane.karta_pobytu_id, lekarz],
    );
    return wynik.rows[0].id;
}

export async function oznaczPobranie(klient, id) {
    await klient.query("UPDATE zlecenie_badania SET material_pobrany = true WHERE id = $1", [id]);
}

export async function zapiszWynik(klient, id, dane) {
    await klient.query(
        `UPDATE zlecenie_badania SET wynik = $2, czy_krytyczny = $3,
            data_alertu = CASE WHEN NOT $3::boolean THEN NULL
                WHEN NOT czy_krytyczny OR wynik IS DISTINCT FROM $2::text THEN LOCALTIMESTAMP ELSE data_alertu END,
            data_odczytu_alertu = CASE WHEN NOT $3::boolean OR NOT czy_krytyczny OR wynik IS DISTINCT FROM $2::text
                THEN NULL ELSE data_odczytu_alertu END
         WHERE id = $1`,
        [id, dane.wynik, dane.czy_krytyczny],
    );
}
