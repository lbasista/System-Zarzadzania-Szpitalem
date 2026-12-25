export async function pobierzOddzial(klient, oddzial) {
    const wynik = await klient.query(
        "SELECT id AS oddzial_id, nazwa AS oddzial, (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Warsaw')::date::text AS data FROM oddzial WHERE id = $1",
        [oddzial],
    );
    return wynik.rows[0];
}

export async function podsumujDiety(klient, oddzial) {
    const wynik = await klient.query(
        `SELECT NULLIF(btrim(p.dieta), '') AS dieta, count(DISTINCT p.id)::integer AS liczba_pacjentow
         FROM karta_pobytu k JOIN pacjent p ON p.id = k.pacjent_id
         JOIN lozko l ON l.id = k.lozko_id JOIN sala s ON s.id = l.sala_id
         WHERE s.oddzial_id = $1 AND k.data_wypisu IS NULL
         GROUP BY NULLIF(btrim(p.dieta), '') ORDER BY dieta NULLS LAST`,
        [oddzial],
    );
    return wynik.rows;
}
