const widok = `SELECT z.id, z.nazwa_procedury, z.termin, z.wymaga_sali_r,
    z.sala_r_zaakceptowana, z.sala_r_odrzucona, z.karta_pobytu_id, z.ordynator_id,
    CASE WHEN NOT z.wymaga_sali_r THEN 'Nie_wymaga'
         WHEN z.sala_r_zaakceptowana THEN 'Zaakceptowana'
         WHEN z.sala_r_odrzucona THEN 'Do_poprawy'
         ELSE 'Oczekuje' END AS status_sali_r,
    k.pacjent_id, s.oddzial_id
    FROM zabieg_operacyjny z JOIN karta_pobytu k ON k.id = z.karta_pobytu_id
    JOIN lozko l ON l.id = k.lozko_id JOIN sala s ON s.id = l.sala_id`;

export async function pobierzZabiegi(klient, oddzial, filtr) {
    const wynik = await klient.query(
        widok + ` WHERE s.oddzial_id = $1 AND ($2::bigint IS NULL OR z.karta_pobytu_id = $2)
          AND (NOT $3::boolean OR (z.wymaga_sali_r AND NOT z.sala_r_zaakceptowana AND NOT z.sala_r_odrzucona))
          ORDER BY z.termin, z.id`,
        [oddzial, filtr.karta_pobytu_id, filtr.oczekujace],
    );
    return wynik.rows;
}

export async function znajdzZabieg(klient, id, oddzial) {
    const wynik = await klient.query(widok + " WHERE z.id = $1 AND s.oddzial_id = $2", [id, oddzial]);
    return wynik.rows[0];
}

export async function znajdzOrdynatora(klient, oddzial) {
    const wynik = await klient.query(
        "SELECT id FROM pracownik WHERE oddzial_id = $1 AND rola = 'Ordynator' AND aktywny ORDER BY id LIMIT 1 FOR SHARE",
        [oddzial],
    );
    return wynik.rows[0]?.id;
}

export async function czyPrzyszlyTermin(klient, termin) {
    const wynik = await klient.query("SELECT $1::timestamp > LOCALTIMESTAMP AS przyszly", [termin]);
    return wynik.rows[0].przyszly;
}

export async function dodajZabieg(klient, dane, ordynator) {
    const wynik = await klient.query(
        `INSERT INTO zabieg_operacyjny (nazwa_procedury, termin, wymaga_sali_r, karta_pobytu_id, ordynator_id)
         VALUES ($1, $2::timestamp, $3, $4, $5) RETURNING id`,
        [dane.nazwa_procedury, dane.termin, dane.wymaga_sali_r, dane.karta_pobytu_id, ordynator],
    );
    return wynik.rows[0].id;
}

export async function edytujZabieg(klient, id, dane, ordynator) {
    await klient.query(
        `UPDATE zabieg_operacyjny SET nazwa_procedury = $2, termin = $3::timestamp,
         wymaga_sali_r = $4, sala_r_zaakceptowana = false, sala_r_odrzucona = false, ordynator_id = $5
         WHERE id = $1`,
        [id, dane.nazwa_procedury, dane.termin, dane.wymaga_sali_r, ordynator],
    );
}

export async function rozpatrzSaleR(klient, id, zaakceptowana, autor) {
    await klient.query(
        "UPDATE zabieg_operacyjny SET sala_r_zaakceptowana = $2, sala_r_odrzucona = NOT $2, ordynator_id = $3 WHERE id = $1",
        [id, zaakceptowana, autor],
    );
}
