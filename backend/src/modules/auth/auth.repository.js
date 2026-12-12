import { pool } from "../../config/database.js";

export async function znajdzPracownikaPoEmailu(email) {
    const wynik = await pool.query(
        "select id, email, haslo_hash, rola, aktywny FROM pracownik WHERE email = $1",
        [email],
    );

    return wynik.rows[0];
}
