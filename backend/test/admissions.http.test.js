import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: dostep do kart pobytu i walidacja operacji", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Lekarz", "Ordynator", "Pielegniarka", "Oddzialowa", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: "1", aktywny: true }));
    const karta = { id: "1", oddzial_id: "1", lozko_id: "1", data_wypisu: null };
    const audyt = [];
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1]) };
        if (sql.includes("FROM pracownik")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("SELECT k.*")) {
            return { rows: sql.includes("WHERE k.id") && p[0] !== "1" ? [] : [karta] };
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
    const base = `http://127.0.0.1:${server.address().port}/api/admissions`;
    const call = (rola, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (rola) headers.Authorization = "Bearer " + generujToken(
            { id: String(role.indexOf(rola) + 1), rola }, "12345678-1234-1234-1234-123456789abc",
        );
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    assert.equal((await call(null)).status, 401);
    for (const rola of role) {
        const wynik = await call(rola);
        assert.equal(wynik.status, ["Dyrektor", "Sanitariusz"].includes(rola) ? 403 : 200);
        assert.equal(wynik.headers.get("cache-control"), "no-store");
    }
    assert.equal((await call("Lekarz", "/1")).status, 200);
    assert.equal((await call("Lekarz", "/2")).status, 404);
    assert.equal((await call("Lekarz", "?aktywne=abc")).status, 400);
    assert.equal((await call("Lekarz", "", "POST", {})).status, 400);
    assert.equal((await call("Pielegniarka", "", "POST", {})).status, 403);
    assert.equal((await call("Lekarz", "/1/transfer", "PATCH", {})).status, 400);
    assert.equal((await call("Pielegniarka", "/1/discharge", "POST")).status, 403);
    assert.equal((await call("Lekarz", "/1/discharge/approval", "PATCH", { zatwierdzony: true })).status, 403);
    assert.equal((await call("Ordynator", "/1/discharge/approval", "PATCH", { zatwierdzony: "true" })).status, 400);
    assert.ok(audyt.some(p => p[0] === "ODCZYT_POBYTU"));
    assert.ok(audyt.some(p => p[0] === "LISTA_POBYTOW"));
});
