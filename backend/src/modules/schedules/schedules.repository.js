const kolumny = "id, data_od, data_do, pracownik_id";
const widok = `SELECT g.id, g.data_od, g.data_do, g.pracownik_id,
    p.imie, p.nazwisko, p.rola, p.oddzial_id
    FROM grafik_dyzurow g JOIN pracownik p ON p.id = g.pracownik_id`;
const zakres = "(g.pracownik_id = $1 OR (p.oddzial_id = $2 AND p.rola = ANY($3::text[])))";

export async function pobierzGrafik(klient, autor, oddzial, role, filtr) {
    const wynik = await klient.query(
        widok + ` WHERE ${zakres}
          AND ($4::bigint IS NULL OR g.pracownik_id = $4)
          AND ($5::timestamp IS NULL OR g.data_do > $5)
          AND ($6::timestamp IS NULL OR g.data_od < $6)
          ORDER BY g.data_od, g.id`,
        [autor, oddzial, role, filtr.pracownik_id, filtr.data_od, filtr.data_do],
    );
    return wynik.rows;
}

export async function znajdzDyzur(klient, id, autor, oddzial, role) {
    const wynik = await klient.query(
        widok + " WHERE " + zakres + " AND g.id = $4",
        [autor, oddzial, role, id],
    );
    return wynik.rows[0];
}

export async function zablokujGrafik(klient) {
    // Zapobiega rownoczesnemu zapisaniu nakladajacych sie dyzurow.
    await klient.query("LOCK TABLE grafik_dyzurow IN SHARE ROW EXCLUSIVE MODE");
}

export async function znajdzPracownika(klient, id) {
    const wynik = await klient.query(
        "SELECT id, rola, oddzial_id, aktywny FROM pracownik WHERE id = $1 FOR SHARE",
        [id],
    );
    return wynik.rows[0];
}

export async function czyKolizja(klient, pracownik, dane, id = null) {
    const wynik = await klient.query(
        `SELECT EXISTS (SELECT 1 FROM grafik_dyzurow
         WHERE pracownik_id = $1 AND data_od < $3::timestamp AND data_do > $2::timestamp
           AND ($4::bigint IS NULL OR id <> $4)) AS kolizja`,
        [pracownik, dane.data_od, dane.data_do, id],
    );
    return wynik.rows[0].kolizja;
}

export async function dodajDyzur(klient, dane) {
    const wynik = await klient.query(
        `INSERT INTO grafik_dyzurow (data_od, data_do, pracownik_id)
         VALUES ($1::timestamp, $2::timestamp, $3) RETURNING ` + kolumny,
        [dane.data_od, dane.data_do, dane.pracownik_id],
    );
    return wynik.rows[0];
}

export async function edytujDyzur(klient, id, dane) {
    const wynik = await klient.query(
        "UPDATE grafik_dyzurow SET data_od = $2::timestamp, data_do = $3::timestamp WHERE id = $1 RETURNING " + kolumny,
        [id, dane.data_od, dane.data_do],
    );
    return wynik.rows[0];
}

export async function usunDyzur(klient, id) {
    await klient.query("DELETE FROM grafik_dyzurow WHERE id = $1", [id]);
}
