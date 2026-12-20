const widok = `SELECT k.*, s.oddzial_id, s.id AS sala_id
    FROM karta_pobytu k JOIN lozko l ON l.id = k.lozko_id
    JOIN sala s ON s.id = l.sala_id`;

export async function pobierzPobyty(klient, oddzial, aktywne) {
    const wynik = await klient.query(
        widok + " WHERE s.oddzial_id = $1 AND (NOT $2::boolean OR k.data_wypisu IS NULL) ORDER BY k.data_przyjecia DESC, k.id DESC",
        [oddzial, aktywne],
    );
    return wynik.rows;
}

export async function znajdzPobyt(klient, id, oddzial = null) {
    const wynik = await klient.query(
        widok + " WHERE k.id = $1 AND ($2::bigint IS NULL OR s.oddzial_id = $2)",
        [id, oddzial],
    );
    return wynik.rows[0];
}

export async function zablokujPobyt(klient, id, oddzial) {
    // Po uzyskaniu blokady ponownie odczytujemy aktualny oddzial.
    const wynik = await klient.query(
        "SELECT k.id FROM karta_pobytu k JOIN lozko l ON l.id = k.lozko_id JOIN sala s ON s.id = l.sala_id WHERE k.id = $1 AND s.oddzial_id = $2 FOR UPDATE OF k",
        [id, oddzial],
    );
    if (!wynik.rows.length) return undefined;
    return znajdzPobyt(klient, id, oddzial);
}

export async function zablokujPacjenta(klient, id) {
    const wynik = await klient.query("SELECT id FROM pacjent WHERE id = $1 FOR UPDATE", [id]);
    return wynik.rows[0];
}

export async function czyAktywnyPobytPacjenta(klient, id) {
    const wynik = await klient.query(
        "SELECT EXISTS (SELECT 1 FROM karta_pobytu WHERE pacjent_id = $1 AND data_wypisu IS NULL) AS aktywny",
        [id],
    );
    return wynik.rows[0].aktywny;
}

export async function zablokujLozka(klient, ids) {
    // Stala kolejnosc blokad: oddzial, sala, lozko.
    const { rows: polozenia } = await klient.query(
        "SELECT l.id, l.sala_id, s.oddzial_id FROM lozko l JOIN sala s ON s.id = l.sala_id WHERE l.id = ANY($1::bigint[])",
        [ids],
    );
    if (polozenia.length !== ids.length) return [];
    await klient.query("SELECT id FROM oddzial WHERE id = ANY($1::bigint[]) ORDER BY id FOR SHARE",
        [polozenia.map(x => x.oddzial_id)]);
    await klient.query("SELECT id FROM sala WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE",
        [polozenia.map(x => x.sala_id)]);
    await klient.query("SELECT id FROM lozko WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE", [ids]);
    const wynik = await klient.query(
        `SELECT l.id, l.status, s.oddzial_id, s.wylaczona_z_uzytku, o.przyjecia_wstrzymane
         FROM lozko l JOIN sala s ON s.id = l.sala_id JOIN oddzial o ON o.id = s.oddzial_id
         WHERE l.id = ANY($1::bigint[])`,
        [ids],
    );
    return wynik.rows;
}

export async function dodajPobyt(klient, dane, lekarz) {
    const wynik = await klient.query(
        `INSERT INTO karta_pobytu (data_przyjecia, tryb_przyjecia, stan_zdrowia, pacjent_id, lekarz_id, lozko_id)
         VALUES (LOCALTIMESTAMP, $1, $2, $3, $4, $5) RETURNING id`,
        [dane.tryb_przyjecia, dane.stan_zdrowia, dane.pacjent_id, lekarz, dane.lozko_id],
    );
    return wynik.rows[0].id;
}

export async function zmienStanZdrowia(klient, id, stan) {
    await klient.query("UPDATE karta_pobytu SET stan_zdrowia = $2 WHERE id = $1", [id, stan]);
}

export async function przeniesPobyt(klient, id, lozko) {
    await klient.query("UPDATE karta_pobytu SET lozko_id = $2 WHERE id = $1", [id, lozko]);
}

export async function zlecWypis(klient, id) {
    await klient.query("UPDATE karta_pobytu SET wypis_oczekuje = true WHERE id = $1", [id]);
}

export async function rozpatrzWypis(klient, id, zatwierdzony) {
    await klient.query(
        `UPDATE karta_pobytu SET wypis_oczekuje = false, wypis_zatwierdzony = $2,
         data_wypisu = CASE WHEN $2 THEN LOCALTIMESTAMP ELSE NULL END WHERE id = $1`,
        [id, zatwierdzony],
    );
}
