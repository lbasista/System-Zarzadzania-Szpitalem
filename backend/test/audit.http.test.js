import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: dziennik audytowy, filtry, stronicowanie i dostep tylko dyrektora", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Lekarz", "Ordynator", "Pielegniarka", "Oddzialowa", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: "1", aktywny: true }));
    const wpisy = [
        { id: "1", data_czas: "2026-12-24T11:00:00", akcja: "LOGOWANIE", szczegoly: null, pracownik_id: "2" },
        { id: "2", data_czas: "2026-12-25T10:00:00", akcja: "ODCZYT_POBYTU", szczegoly: '{"karta_id":"1"}', pracownik_id: "2" },
        { id: "3", data_czas: "2026-12-25T15:00:00", akcja: "LOGOWANIE", szczegoly: null, pracownik_id: "3" },
    ];
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1] && x.aktywny) };
        if (sql.includes("FROM pracownik WHERE")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            wpisy.push({ id: String(wpisy.length + 1), data_czas: "2026-12-25T23:00:00", akcja: p[0], szczegoly: p[1], pracownik_id: p[2] });
            return { rows: [] };
        }
        if (sql.startsWith("SELECT a.id, a.data_czas")) {
            if (sql.includes("WHERE a.id =")) return { rows: wpisy.filter(w => w.id === p[0]) };
            return { rows: wpisy.filter(w =>
                (p[0] === null || p[0] === w.pracownik_id) && (p[1] === null || p[1] === w.akcja) &&
                (p[2] === null || w.data_czas.slice(0, 10) >= p[2]) && (p[3] === null || w.data_czas.slice(0, 10) <= p[3]) &&
                (p[4] === null || BigInt(w.id) < BigInt(p[4]))).reverse().slice(0, p[5]) };
        }
        throw new Error("Nieoczekiwane zapytanie");
    };
    const originalQuery = pool.query, originalConnect = pool.connect;
    pool.query = query;
    pool.connect = async () => ({ query, release() {} });
    const server = app.listen(0, "127.0.0.1");
    t.after(async () => {
        pool.query = originalQuery; pool.connect = originalConnect;
        await new Promise(resolve => server.close(resolve)); await pool.end();
    });
    await new Promise((resolve, reject) => {
        server.once("listening", resolve); server.once("error", reject);
    });
    const base = `http://127.0.0.1:${server.address().port}/api/audit`;
    const call = (id, path = "", method = "GET") => {
        const headers = {};
        if (id) headers.Authorization = "Bearer " + generujToken(pracownicy[id - 1], "12345678-1234-1234-1234-123456789abc");
        return fetch(base + path, { method, headers });
    };
    assert.equal((await call(null)).status, 401);
    for (const id of [2, 3, 4, 5, 6]) assert.equal((await call(id)).status, 403);
    assert.equal((await call(1, "?limit=0")).status, 400);
    const r = await call(1, "?limit=2");
    assert.equal(r.headers.get("cache-control"), "no-store");
    const strona = await r.json();
    assert.deepEqual(strona.map(w => w.id), ["3", "2"]);
    const druga = await (await call(1, "?przed_id=2&limit=2")).json();
    assert.deepEqual(druga.map(w => w.id), ["1"]);
    const filtr = await (await call(1, "?pracownik_id=3&akcja=LOGOWANIE&data_od=2026-12-25&data_do=2026-12-25")).json();
    assert.deepEqual(filtr.map(w => w.id), ["3"]);
    assert.equal((await (await call(1, "/2")).json()).szczegoly, '{"karta_id":"1"}');
    assert.equal((await call(1, "/9999")).status, 404);
    assert.equal((await call(1, "/0")).status, 400);
    assert.equal((await call(1, "/2", "DELETE")).status, 404);
    assert.equal((await call(1, "", "POST")).status, 404);
    assert.ok(wpisy.some(w => w.akcja === "LISTA_AUDYTU" && w.pracownik_id === "1"));
    assert.ok(wpisy.some(w => w.akcja === "ODCZYT_AUDYTU" && w.pracownik_id === "1"));
});
