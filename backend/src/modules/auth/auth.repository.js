import { pool } from "../../config/database.js";

export async function znajdzPracownikaPoIdentyfikatorze(identyfikator) {
    const wynik = await pool.query(
        `SELECT id, email, haslo_hash, rola, aktywny FROM pracownik
         WHERE CASE WHEN strpos($1, '@') > 0 THEN email = $1 ELSE login = $1 END`,
        [identyfikator],
    );
    return wynik.rows[0];
}

export async function utworzSesje(idSesji, pracownik) {
    const wynik = await pool.query(
        `WITH aktualny AS (
             SELECT id FROM pracownik
             WHERE id = $2 AND aktywny AND haslo_hash = $3 AND rola = $4
             FOR SHARE
         ), nowa AS (
             INSERT INTO sesja (id, pracownik_id)
             SELECT $1::uuid, id FROM aktualny RETURNING id, pracownik_id
         ), audyt AS (
             INSERT INTO log_audytowy (akcja, pracownik_id)
             SELECT 'LOGOWANIE', pracownik_id FROM nowa
         )
         SELECT id FROM nowa`,
        [idSesji, pracownik.id, pracownik.haslo_hash, pracownik.rola],
    );
    return wynik.rows[0];
}

export async function odnowSesje(idSesji, idPracownika) {
    const wynik = await pool.query(
        `UPDATE sesja s
         SET ostatnia_aktywnosc = GREATEST(s.ostatnia_aktywnosc, statement_timestamp())
         FROM pracownik p
         WHERE s.id = $1 AND s.pracownik_id = $2 AND p.id = s.pracownik_id
           AND p.aktywny AND s.wygasa > statement_timestamp()
           AND s.ostatnia_aktywnosc > statement_timestamp() - interval '10 minutes'
         RETURNING p.id, p.imie, p.nazwisko, p.email, p.login, p.rola, p.oddzial_id`,
        [idSesji, idPracownika],
    );
    return wynik.rows[0];
}

export async function usunSesje(idSesji, idPracownika) {
    await pool.query(
        `WITH usunieta AS (
             DELETE FROM sesja WHERE id = $1 AND pracownik_id = $2 RETURNING pracownik_id
         )
         INSERT INTO log_audytowy (akcja, pracownik_id)
         SELECT 'WYLOGOWANIE', pracownik_id FROM usunieta`,
        [idSesji, idPracownika],
    );
}
