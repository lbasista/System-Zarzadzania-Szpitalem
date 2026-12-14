import { pool } from "../../config/database.js";

export async function pobierzOddzialy(zakres) {
    const wynik = await pool.query(
        "SELECT id, nazwa, przyjecia_wstrzymane FROM oddzial WHERE ($1::bigint IS NULL OR id = $1) ORDER BY id",
        [zakres],
    );
    return wynik.rows;
}

export async function znajdzOddzial(id) {
    const wynik = await pool.query(
        "SELECT id, nazwa, przyjecia_wstrzymane FROM oddzial WHERE id = $1",
        [id],
    );
    return wynik.rows[0];
}

export async function dodajOddzial(nazwa, pracownikId) {
    const wynik = await pool.query(
        `WITH zmiana AS (
            INSERT INTO oddzial (nazwa) VALUES ($1)
            RETURNING id, nazwa, przyjecia_wstrzymane
        ), audyt AS (
            INSERT INTO log_audytowy (akcja, szczegoly, pracownik_id)
            SELECT 'DODANIE_ODDZIALU', row_to_json(zmiana)::text, $2 FROM zmiana
        )
        SELECT * FROM zmiana`,
        [nazwa, pracownikId],
    );
    return wynik.rows[0];
}

export async function edytujOddzial(id, nazwa, pracownikId) {
    const wynik = await pool.query(
        `WITH zmiana AS (
            UPDATE oddzial SET nazwa = $2 WHERE id = $1
            RETURNING id, nazwa, przyjecia_wstrzymane
        ), audyt AS (
            INSERT INTO log_audytowy (akcja, szczegoly, pracownik_id)
            SELECT 'EDYCJA_ODDZIALU', row_to_json(zmiana)::text, $3 FROM zmiana
        )
        SELECT * FROM zmiana`,
        [id, nazwa, pracownikId],
    );
    return wynik.rows[0];
}

export async function zmienStatusOddzialu(id, status, pracownikId) {
    const wynik = await pool.query(
        `WITH zmiana AS (
            UPDATE oddzial SET przyjecia_wstrzymane = $2 WHERE id = $1
            RETURNING id, nazwa, przyjecia_wstrzymane
        ), audyt AS (
            INSERT INTO log_audytowy (akcja, szczegoly, pracownik_id)
            SELECT 'STATUS_PRZYJEC', row_to_json(zmiana)::text, $3 FROM zmiana
        )
        SELECT * FROM zmiana`,
        [id, status, pracownikId],
    );
    return wynik.rows[0];
}
