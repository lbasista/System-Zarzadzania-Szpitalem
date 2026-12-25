import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";

// Rzeczywiste Express, bcrypt i JWT; PostgreSQL zastąpiony symulacją repozytorium.
test("HTTP: logowanie, sesje i profil", async t => {
    process.env.JWT_SECRET = "test-only-secret-not-for-production";
    const pracownik = {
        id: "1", email: "lekarz@zszs.pl", login: "lekarz", rola: "Ordynator",
        aktywny: true, haslo_hash: await bcrypt.hash("haslo123", 4),
        imie: "Jan", nazwisko: "Demo", oddzial_id: "2",
    };
    const sesje = new Map();
    const audyt = [];
    const serwer = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        serwer.once("listening", resolve);
        serwer.once("error", reject);
    });
    const oryginal = pool.query;
    t.after(async () => {
        pool.query = oryginal;
        await new Promise(resolve => serwer.close(resolve));
        await pool.end();
    });
    pool.query = async (sql, param) => {
        if (sql.includes("SELECT id, email, haslo_hash"))
            return { rows: [pracownik.email, pracownik.login].includes(param[0]) ? [pracownik] : [] };
        if (sql.includes("INSERT INTO sesja")) {
            if (!pracownik.aktywny || param[2] !== pracownik.haslo_hash || param[3] !== pracownik.rola)
                return { rows: [] };
            assert.ok(sql.includes("INSERT INTO log_audytowy") && sql.includes("'LOGOWANIE'"));
            audyt.push("LOGOWANIE");
            sesje.set(param[0], true);
            return { rows: [{ id: param[0] }] };
        }
        if (sql.includes("UPDATE sesja s")) {
            const { haslo_hash, aktywny, ...profil } = pracownik;
            return { rows: aktywny && sesje.get(param[0]) && param[1] === pracownik.id ? [profil] : [] };
        }
        if (sql.includes("DELETE FROM sesja")) {
            assert.ok(sql.includes("INSERT INTO log_audytowy") && sql.includes("'WYLOGOWANIE'"));
            if (sesje.delete(param[0])) audyt.push("WYLOGOWANIE");
            return { rows: [] };
        }
        throw new Error("Nieoczekiwane zapytanie testowe");
    };
    const base = `http://127.0.0.1:${serwer.address().port}/api/auth`;
    const post = (body) => fetch(`${base}/login`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const auth = (token, path = "me", method = "GET") => fetch(`${base}/${path}`, {
        method, headers: { Authorization: `Bearer ${token}` },
    });
    const zaloguj = async body => {
        const r = await post(body);
        assert.equal(r.status, 200);
        const wynik = await r.json();
        assert.equal(wynik.rola, "Ordynator");
        return wynik.token;
    };
    assert.equal((await post({ email: pracownik.email, haslo: "zle" })).status, 401);
    assert.equal((await post({ login: "brak", haslo: "haslo123" })).status, 401);
    assert.equal((await post({ login: pracownik.login })).status, 400);
    const token = await zaloguj({ email: pracownik.email, haslo: "haslo123" });
    const profil = await auth(token);
    assert.equal(profil.status, 200);
    const dane = await profil.json();
    assert.equal(dane.email, pracownik.email);
    assert.equal(dane.haslo_hash, undefined);
    assert.ok(dane.uprawnienia.includes("karty:edytuj"));
    assert.equal((await fetch(`${base}/me`)).status, 401);
    assert.equal((await auth("bledny-token")).status, 401);
    const wygasly = jwt.sign({ id: pracownik.id, sid: jwt.decode(token).sid }, process.env.JWT_SECRET, { expiresIn: -1 });
    assert.equal((await auth(wygasly)).status, 401);
    assert.equal((await auth(token, "logout", "POST")).status, 204);
    assert.equal((await auth(token)).status, 401);
    const drugi = await zaloguj({ login: pracownik.login, haslo: "haslo123" });
    sesje.set(jwt.decode(drugi).sid, false); // symulacja wygaśnięcia w bazie
    assert.equal((await auth(drugi)).status, 401);
    const trzeci = await zaloguj({ login: pracownik.login, haslo: "haslo123" });
    pracownik.aktywny = false;
    assert.equal((await auth(trzeci)).status, 401);
    assert.equal((await post({ login: pracownik.login, haslo: "haslo123" })).status, 401);
    assert.deepEqual(audyt, ["LOGOWANIE", "WYLOGOWANIE", "LOGOWANIE", "LOGOWANIE"]);
});
