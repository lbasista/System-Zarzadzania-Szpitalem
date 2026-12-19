import { pool } from "../../config/database.js";

const kolumny = "id, numer, status, sala_id, dezynfekcja_zakonczona";
const widok = `SELECT l.id, l.numer, l.status, l.sala_id, l.dezynfekcja_zakonczona,
    s.oddzial_id, s.wylaczona_z_uzytku AS sala_wylaczona, o.przyjecia_wstrzymane,
    (l.status = 'Wolne' AND NOT s.wylaczona_z_uzytku AND NOT o.przyjecia_wstrzymane
        AND NOT EXISTS (
            SELECT 1 FROM karta_pobytu k WHERE k.lozko_id = l.id AND k.data_wypisu IS NULL
        )) AS dostepne
    FROM lozko l JOIN sala s ON s.id = l.sala_id JOIN oddzial o ON o.id = s.oddzial_id`;

export async function pobierzLozka(filtr) {
    const wynik = await pool.query(
        `WITH dane AS (${widok})
         SELECT * FROM dane
         WHERE ($1::bigint IS NULL OR oddzial_id = $1)
           AND ($2::bigint IS NULL OR sala_id = $2)
           AND ($3::status_lozka IS NULL OR status = $3)
           AND ($4::boolean IS NULL OR dostepne = $4)
           AND ($5::boolean IS NULL OR dezynfekcja_zakonczona = $5)
         ORDER BY oddzial_id, sala_id, id`,
        [filtr.oddzial_id, filtr.sala_id, filtr.status, filtr.dostepne, filtr.dezynfekcja_zakonczona],
    );
    return wynik.rows;
}

export async function znajdzLozko(id, zakres, klient = pool) {
    const wynik = await klient.query(
        widok + " WHERE l.id = $1 AND ($2::bigint IS NULL OR s.oddzial_id = $2)",
        [id, zakres],
    );
    return wynik.rows[0];
}

export async function znajdzSaleLozka(klient, id, zakres) {
    const wynik = await klient.query(
        "SELECT l.sala_id FROM lozko l JOIN sala s ON s.id = l.sala_id WHERE l.id = $1 AND s.oddzial_id = $2",
        [id, zakres],
    );
    return wynik.rows[0]?.sala_id;
}

export async function zablokujLozko(klient, id, salaId) {
    const wynik = await klient.query(
        "SELECT " + kolumny + " FROM lozko WHERE id = $1 AND sala_id = $2 FOR UPDATE",
        [id, salaId],
    );
    return wynik.rows[0];
}

export async function czyAktywnyPobyt(klient, id) {
    const wynik = await klient.query(
        "SELECT EXISTS (SELECT 1 FROM karta_pobytu WHERE lozko_id = $1 AND data_wypisu IS NULL) AS aktywny",
        [id],
    );
    return wynik.rows[0].aktywny;
}

export async function dodajLozko(klient, dane) {
    const wynik = await klient.query(
        "INSERT INTO lozko (numer, sala_id, status) VALUES ($1, $2, 'Do_Dezynfekcji') RETURNING " + kolumny,
        [dane.numer, dane.sala_id],
    );
    return wynik.rows[0];
}

export async function edytujLozko(klient, id, numer) {
    const wynik = await klient.query(
        "UPDATE lozko SET numer = $2 WHERE id = $1 RETURNING " + kolumny,
        [id, numer],
    );
    return wynik.rows[0];
}

export async function ustawStatus(klient, id, status, dezynfekcja) {
    const wynik = await klient.query(
        "UPDATE lozko SET status = $2, dezynfekcja_zakonczona = $3 WHERE id = $1 RETURNING " + kolumny,
        [id, status, dezynfekcja],
    );
    return wynik.rows[0];
}
