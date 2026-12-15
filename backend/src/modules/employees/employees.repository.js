import { pool } from "../../config/database.js";

const kolumny = "id, imie, nazwisko, email, login, rola, nr_pwz, oddzial_id, aktywny";

export async function pobierzPracownikow() {
    const wynik = await pool.query("SELECT " + kolumny + " FROM pracownik ORDER BY id");
    return wynik.rows;
}

export async function znajdzPracownika(id, klient = pool) {
    const wynik = await klient.query("SELECT " + kolumny + " FROM pracownik WHERE id = $1", [id]);
    return wynik.rows[0];
}

export async function transakcja(fn) {
    const klient = await pool.connect();
    try {
        await klient.query("BEGIN");
        await klient.query("LOCK TABLE pracownik IN SHARE ROW EXCLUSIVE MODE");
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

export async function policzDyrektorow(klient) {
    const wynik = await klient.query("SELECT count(*)::int AS liczba FROM pracownik WHERE rola = 'Dyrektor' AND aktywny");
    return wynik.rows[0].liczba;
}

export async function dodajPracownika(klient, p, hash) {
    const wynik = await klient.query(
        "INSERT INTO pracownik (imie, nazwisko, email, login, rola, nr_pwz, oddzial_id, haslo_hash) " +
        "VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING " + kolumny,
        [p.imie, p.nazwisko, p.email, p.login, p.rola, p.nr_pwz, p.oddzial_id, hash],
    );
    return wynik.rows[0];
}

export async function edytujPracownika(klient, p) {
    const wynik = await klient.query(
        "UPDATE pracownik SET imie = $2, nazwisko = $3, email = $4, login = $5, rola = $6, nr_pwz = $7, oddzial_id = $8 WHERE id = $1 RETURNING " + kolumny,
        [p.id, p.imie, p.nazwisko, p.email, p.login, p.rola, p.nr_pwz, p.oddzial_id],
    );
    return wynik.rows[0];
}

export async function ustawStatus(klient, id, aktywny) {
    const wynik = await klient.query(
        "UPDATE pracownik SET aktywny = $2 WHERE id = $1 RETURNING " + kolumny,
        [id, aktywny],
    );
    return wynik.rows[0];
}

export async function ustawHaslo(klient, id, hash) {
    await klient.query("UPDATE pracownik SET haslo_hash = $2 WHERE id = $1", [id, hash]);
}

export async function zapiszAudyt(klient, akcja, id, autor) {
    await klient.query(
        "INSERT INTO log_audytowy (akcja, szczegoly, pracownik_id) VALUES ($1, $2, $3)",
        [akcja, JSON.stringify({ pracownik_id: id }), autor],
    );
}
