const widok = `SELECT z.id, z.typ, z.status, z.priorytet_cito, z.sanitariusz_id,
    z.zlecenie_badania_id, z.karta_pobytu_id, z.data_realizacji, s.oddzial_id,
    s.id AS sala_id, s.numer AS sala_numer, l.id AS lozko_id, l.numer AS lozko_numer, k.pacjent_id
    FROM zlecenie_logistyczne z JOIN karta_pobytu k ON k.id = z.karta_pobytu_id
    JOIN lozko l ON l.id = k.lozko_id JOIN sala s ON s.id = l.sala_id`;
const zakres = `($1::boolean OR ($2::bigint IS NOT NULL AND s.oddzial_id = $2)
    OR ($3::bigint IS NOT NULL AND z.sanitariusz_id = $3))`;

export async function pobierzZlecenia(klient, dostep, filtr) {
    const wynik = await klient.query(
        widok + ` WHERE ${zakres} AND ($4::status_zlecenia IS NULL OR z.status = $4)
          AND ($5::bigint IS NULL OR z.karta_pobytu_id = $5)
          ORDER BY z.priorytet_cito DESC, z.id DESC`,
        [...dostep, filtr.status, filtr.karta_pobytu_id],
    );
    return wynik.rows;
}

export async function znajdzZlecenie(klient, id, dostep) {
    const wynik = await klient.query(widok + " WHERE " + zakres + " AND z.id = $4", [...dostep, id]);
    return wynik.rows[0];
}

export async function dodajZlecenie(klient, dane) {
    const wynik = await klient.query(
        `INSERT INTO zlecenie_logistyczne (typ, priorytet_cito, sanitariusz_id, zlecenie_badania_id, karta_pobytu_id)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [dane.typ, dane.priorytet_cito, dane.sanitariusz_id, dane.zlecenie_badania_id, dane.karta_pobytu_id],
    );
    return wynik.rows[0].id;
}

export async function ustawStatus(klient, id, aktualny, nowy, autor) {
    const wynik = await klient.query(
        `UPDATE zlecenie_logistyczne SET status = $3,
         data_realizacji = CASE WHEN $3::status_zlecenia = 'Zrealizowany' THEN LOCALTIMESTAMP ELSE NULL END
         WHERE id = $1 AND status = $2 AND sanitariusz_id = $4 RETURNING id`,
        [id, aktualny, nowy, autor],
    );
    return wynik.rows[0];
}
