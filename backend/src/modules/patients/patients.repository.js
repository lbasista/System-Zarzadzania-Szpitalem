const podstawowe = "p.id, p.imie, p.nazwisko";
const medyczne = podstawowe + ", p.pesel, p.dieta";
const lokalizacja =
    ", l.oddzial_id, l.sala_id, l.sala_numer, l.lozko_id, l.lozko_numer";
const kolumny = {
    lekarz: medyczne,
    pielegniarka: medyczne,
    sanitariusz: podstawowe,
};

const pobyt = `
    FROM pacjent p
    LEFT JOIN LATERAL (
        SELECT s.oddzial_id, s.id AS sala_id, s.numer AS sala_numer, b.id AS lozko_id, b.numer AS lozko_numer
        FROM karta_pobytu k JOIN lozko b ON b.id = k.lozko_id JOIN sala s ON s.id = b.sala_id
        WHERE k.pacjent_id = p.id AND k.data_wypisu IS NULL AND s.oddzial_id = $1
        ORDER BY k.data_przyjecia DESC, k.id DESC LIMIT 1
    ) l ON true`;

const bezAktywnegoPobytu = `($2::boolean AND NOT EXISTS (
    SELECT 1 FROM karta_pobytu k WHERE k.pacjent_id = p.id AND k.data_wypisu IS NULL
))`;

export async function pobierzPacjentow(klient, oddzial, rodzaj, filtr) {
    const wynik = await klient.query(
        "SELECT " +
            kolumny[rodzaj] +
            lokalizacja +
            pobyt +
            ` WHERE l.lozko_id IS NOT NULL
          AND ($2::text IS NULL OR p.pesel = $2)
          AND ($3::text IS NULL OR lower(p.nazwisko) = lower($3)
          OR lower(p.imie) = lower($3)
          OR lower(p.imie || ' ' || p.nazwisko) = lower($3)
          OR lower(p.nazwisko || ' ' || p.imie) = lower($3))
          ORDER BY p.nazwisko, p.imie, p.id LIMIT $4 OFFSET $5`,
        [
            oddzial,
            filtr.pesel ?? null,
            filtr.nazwisko ?? null,
            filtr.limit,
            filtr.offset,
        ],
    );
    return wynik.rows;
}

export async function szukajWRejestrze(klient, filtr) {
    const wynik = await klient.query(
        "SELECT " +
            podstawowe +
            ", p.pesel" +
            ` FROM pacjent p
          WHERE ($1::text IS NOT NULL OR $2::text IS NOT NULL)
          AND ($1::text IS NULL OR p.pesel = $1)
          AND ($2::text IS NULL OR lower(p.nazwisko) = lower($2)
          OR lower(p.imie) = lower($2)
          OR lower(p.imie || ' ' || p.nazwisko) = lower($2)
          OR lower(p.nazwisko || ' ' || p.imie) = lower($2))
          ORDER BY p.nazwisko, p.imie, p.id LIMIT $3 OFFSET $4`,
        [filtr.pesel, filtr.nazwisko, filtr.limit, filtr.offset],
    );
    return wynik.rows;
}

export async function znajdzPacjenta(
    klient,
    id,
    oddzial,
    rodzaj,
    bezPobytu = false,
    blokada = false,
) {
    const wynik = await klient.query(
        "SELECT " +
            kolumny[rodzaj] +
            lokalizacja +
            pobyt +
            " WHERE p.id = $3 AND (l.lozko_id IS NOT NULL OR " +
            bezAktywnegoPobytu +
            ")" +
            (blokada ? " FOR UPDATE OF p" : ""),
        [oddzial, bezPobytu, id],
    );
    return wynik.rows[0];
}

export async function dodajPacjenta(klient, dane) {
    const wynik = await klient.query(
        `INSERT INTO pacjent (pesel, imie, nazwisko, dieta)
         VALUES ($1, $2, $3, $4)
         RETURNING id, pesel, imie, nazwisko, dieta`,
        [dane.pesel, dane.imie, dane.nazwisko, dane.dieta ?? null],
    );
    return wynik.rows[0];
}

export async function edytujPacjenta(klient, id, dane) {
    const wynik = await klient.query(
        `UPDATE pacjent SET pesel = $2, imie = $3, nazwisko = $4, dieta = $5
         WHERE id = $1 RETURNING id, pesel, imie, nazwisko, dieta`,
        [id, dane.pesel, dane.imie, dane.nazwisko, dane.dieta],
    );
    return wynik.rows[0];
}

export async function zapiszAudyt(klient, akcja, szczegoly, autor) {
    await klient.query(
        "INSERT INTO log_audytowy (akcja, szczegoly, pracownik_id) VALUES ($1, $2, $3)",
        [akcja, JSON.stringify(szczegoly), autor],
    );
}
