import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: zlecenie badania, probka, wynik i uprawnienia", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Lekarz", "Ordynator", "Pielegniarka", "Oddzialowa", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: "1", aktywny: true }));
    const karta = { id: "1", oddzial_id: "1", pacjent_id: "1", data_wypisu: null };
    const badania = [];
    const audyt = [];
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1]) };
        if (sql.includes("FROM pracownik")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("SELECT k.id FROM karta_pobytu") || sql.startsWith("SELECT k.*"))
            return { rows: karta.id === p[0] && karta.oddzial_id === p[1] ? [karta] : [] };
        if (sql.startsWith("SELECT z.id")) {
            const rows = sql.includes("WHERE z.id") ?
                badania.filter(b => b.id === p[0] && b.oddzial_id === p[1]) :
                badania.filter(b => b.oddzial_id === p[0] &&
                    (p[1] === null || b.karta_pobytu_id === p[1]) &&
                    (p[2] === null || b.czy_krytyczny === p[2]));
            return { rows };
        }
        if (sql.startsWith("INSERT INTO zlecenie_badania")) {
            const badanie = { id: String(badania.length + 1), typ_badania: p[0], karta_pobytu_id: p[1],
                lekarz_id: p[2], oddzial_id: karta.oddzial_id, pacjent_id: karta.pacjent_id,
                material_pobrany: false, wynik: null, czy_krytyczny: false };
            badania.push(badanie);
            return { rows: [{ id: badanie.id }] };
        }
        if (sql.startsWith("UPDATE zlecenie_badania SET material_pobrany")) {
            badania.find(b => b.id === p[0]).material_pobrany = true;
            return { rows: [] };
        }
        if (sql.startsWith("UPDATE zlecenie_badania SET wynik")) {
            Object.assign(badania.find(b => b.id === p[0]), { wynik: p[1], czy_krytyczny: p[2] });
            return { rows: [] };
        }
        throw new Error("Nieoczekiwane zapytanie");
    };
    const originalQuery = pool.query, originalConnect = pool.connect;
    pool.query = query;
    pool.connect = async () => ({ query, release() {} });
    const server = app.listen(0, "127.0.0.1");
    t.after(async () => {
        pool.query = originalQuery;
        pool.connect = originalConnect;
        await new Promise(resolve => server.close(resolve));
        await pool.end();
    });
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    const base = `http://127.0.0.1:${server.address().port}/api/examinations`;
    const call = (rola, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (rola) headers.Authorization = "Bearer " + generujToken(
            { id: String(role.indexOf(rola) + 1), rola }, "12345678-1234-1234-1234-123456789abc",
        );
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    const dane = { karta_pobytu_id: "1", typ_badania: "Morfologia" };
    const wynik = { wynik: "Wynik demonstracyjny", czy_krytyczny: true };
    assert.equal((await call(null)).status, 401);
    for (const rola of role) {
        const r = await call(rola);
        assert.equal(r.status, ["Dyrektor", "Sanitariusz"].includes(rola) ? 403 : 200);
        assert.equal(r.headers.get("cache-control"), "no-store");
    }
    assert.equal((await call("Lekarz", "", "POST", { ...dane, karta_pobytu_id: "2" })).status, 404);
    assert.equal((await call("Pielegniarka", "", "POST", dane)).status, 403);
    const r = await call("Lekarz", "", "POST", dane);
    assert.equal(r.status, 201);
    assert.equal((await r.json()).lekarz_id, "2");
    assert.equal((await call("Lekarz", "/1/result", "PATCH", wynik)).status, 409);
    assert.equal((await call("Lekarz", "/1/sample", "PATCH")).status, 403);
    assert.equal((await call("Pielegniarka", "/1/sample", "PATCH")).status, 200);
    assert.equal((await call("Pielegniarka", "/1/result", "PATCH", wynik)).status, 403);
    assert.equal((await call("Ordynator", "/1/result", "PATCH", wynik)).status, 200);
    assert.equal((await (await call("Pielegniarka", "/1")).json()).wynik, wynik.wynik);
    assert.equal((await (await call("Lekarz", "?czy_krytyczny=true")).json()).length, 1);
    assert.equal((await (await call("Lekarz", "?karta_pobytu_id=2")).json()).length, 0);
    pracownicy[1].oddzial_id = "2";
    assert.equal((await call("Lekarz", "/1")).status, 404);
    assert.equal((await call("Lekarz", "/1/result", "PATCH", wynik)).status, 404);
    assert.ok(audyt.some(p => p[0] === "WYNIK_BADANIA"));
    assert.ok(audyt.every(p => !p[1].includes(wynik.wynik)));
});
