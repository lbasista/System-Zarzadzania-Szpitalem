import { pool } from "../../config/database.js";

const kolumny = "id, numer, typ_sali, wylaczona_z_uzytku, oddzial_id";

export async function pobierzSale(zakres) {
    const wynik = await pool.query(
        "SELECT " + kolumny + " FROM sala WHERE ($1::bigint IS NULL OR oddzial_id = $1) ORDER BY oddzial_id, id",
        [zakres],
    );
    return wynik.rows;
}

export async function znajdzSale(id, zakres, klient = pool, blokada = false) {
    const wynik = await klient.query(
        "SELECT " + kolumny + " FROM sala WHERE id = $1 AND ($2::bigint IS NULL OR oddzial_id = $2)" +
        (blokada ? " FOR UPDATE" : ""),
        [id, zakres],
    );
    return wynik.rows[0];
}

export async function transakcja(fn) {
    const klient = await pool.connect();
    try {
        await klient.query("BEGIN");
        const wynik = await fn(klient);
        await klient.query("COMMIT");
        return wynik;
    } catch (err) {
        await klient.query("ROLLBACK");
        throw err;
    } finally {
        klient.release();
    }
}

export async function znajdzAutora(klient, id) {
    const wynik = await klient.query(
        "SELECT id, rola, oddzial_id, aktywny FROM pracownik WHERE id = $1 FOR SHARE",
        [id],
    );
    return wynik.rows[0];
}

export async function dodajSale(klient, dane) {
    const wynik = await klient.query(
        "INSERT INTO sala (numer, typ_sali, oddzial_id) VALUES ($1, $2, $3) RETURNING " + kolumny,
        [dane.numer, dane.typ_sali, dane.oddzial_id],
    );
    return wynik.rows[0];
}

export async function edytujSale(klient, id, dane) {
    const wynik = await klient.query(
        "UPDATE sala SET numer = $2, typ_sali = $3 WHERE id = $1 RETURNING " + kolumny,
        [id, dane.numer, dane.typ_sali],
    );
    return wynik.rows[0];
}

export async function zablokujLozka(klient, id) {
    const wynik = await klient.query(
        "SELECT id, status FROM lozko WHERE sala_id = $1 ORDER BY id FOR UPDATE",
        [id],
    );
    return wynik.rows;
}

export async function czyAktywnyPobyt(klient, id) {
    const wynik = await klient.query(
        `SELECT EXISTS (
            SELECT 1 FROM karta_pobytu k JOIN lozko l ON l.id = k.lozko_id
            WHERE l.sala_id = $1 AND k.data_wypisu IS NULL
        ) AS aktywny`,
        [id],
    );
    return wynik.rows[0].aktywny;
}

export async function ustawStatus(klient, id, status) {
    const wynik = await klient.query(
        "UPDATE sala SET wylaczona_z_uzytku = $2 WHERE id = $1 RETURNING " + kolumny,
        [id, status],
    );
    return wynik.rows[0];
}

export async function zapiszAudyt(klient, akcja, poprzednia, aktualna, autor) {
    await klient.query(
        "INSERT INTO log_audytowy (akcja, szczegoly, pracownik_id) VALUES ($1, $2, $3)",
        [akcja, JSON.stringify({ poprzednia, aktualna }), autor],
    );
}
