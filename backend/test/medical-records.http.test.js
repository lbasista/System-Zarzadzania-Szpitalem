import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: wpisy medyczne, zalecenia i zatwierdzenie recept", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Lekarz", "Ordynator", "Pielegniarka", "Oddzialowa", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: "1", aktywny: true }));
    const karta = { id: "1", oddzial_id: "1", pacjent_id: "1", data_wypisu: null };
    const wpisy = [], audyt = [];
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1]) };
        if (sql.includes("FROM pracownik WHERE")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("SELECT k.id FROM karta_pobytu") || sql.startsWith("SELECT k.*"))
            return { rows: karta.id === p[0] && karta.oddzial_id === p[1] ? [karta] : [] };
        if (sql.startsWith("SELECT w.*")) return { rows: structuredClone(sql.includes("WHERE w.id") ?
            wpisy.filter(w => w.id === p[0] && karta.oddzial_id === p[1]) :
            wpisy.filter(w => karta.oddzial_id === p[0] && w.karta_pobytu_id === p[1] && (p[2] === null || p[2] === w.typ))) };
        if (sql.startsWith("INSERT INTO wpis_medyczny")) {
            const w = { id: String(wpisy.length + 1), karta_pobytu_id: p[0], pracownik_id: p[1], typ: p[2], tresc: p[3], status: p[4] };
            wpisy.push(w);
            return { rows: [{ id: w.id }] };
        }
        if (sql.startsWith("UPDATE wpis_medyczny SET tresc")) {
            Object.assign(wpisy.find(w => w.id === p[0]), { tresc: p[1], status: p[2] });
            return { rows: [] };
        }
        if (sql.startsWith("UPDATE wpis_medyczny SET status")) {
            wpisy.find(w => w.id === p[0]).status = p[1];
            return { rows: [] };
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
    const base = `http://127.0.0.1:${server.address().port}/api/medical-records`;
    const call = (rola, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (rola) headers.Authorization = "Bearer " + generujToken(
            { id: String(role.indexOf(rola) + 1), rola }, "12345678-1234-1234-1234-123456789abc",
        );
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    const dane = { karta_pobytu_id: "1", typ: "Zalecenie", tresc: "Wpis demonstracyjny" };
    assert.equal((await call(null, "?karta_pobytu_id=1")).status, 401);
    assert.equal((await call("Dyrektor", "?karta_pobytu_id=1")).status, 403);
    assert.equal((await call("Sanitariusz", "?karta_pobytu_id=1")).status, 403);
    assert.equal((await call("Pielegniarka", "", "POST", dane)).status, 403);
    assert.equal((await call("Lekarz", "", "POST", dane)).status, 201);
    assert.equal((await call("Lekarz", "/1/complete", "PATCH")).status, 403);
    assert.equal((await (await call("Pielegniarka", "/1/complete", "PATCH")).json()).status, "Zrealizowany");
    assert.equal((await call("Lekarz", "/1", "PATCH", { tresc: "Korekta" })).status, 409);
    assert.equal((await call("Pielegniarka", "", "POST", { ...dane, typ: "Parametry_zyciowe" })).status, 201);
    assert.equal((await call("Lekarz", "", "POST", { ...dane, typ: "Recepta" })).status, 201);
    assert.equal((await call("Lekarz", "/3/approval", "PATCH", { zatwierdzony: true })).status, 403);
    assert.equal((await (await call("Ordynator", "/3/approval", "PATCH", { zatwierdzony: false })).json()).status, "Do_poprawy");
    assert.equal((await call("Ordynator", "/3", "PATCH", { tresc: "Korekta" })).status, 403);
    assert.equal((await (await call("Lekarz", "/3", "PATCH", { tresc: "Korekta" })).json()).status, "Oczekuje");
    assert.equal((await (await call("Ordynator", "/3/approval", "PATCH", { zatwierdzony: true })).json()).status, "Zatwierdzony");
    assert.equal((await (await call("Pielegniarka", "?karta_pobytu_id=1")).json()).length, 3);
    pracownicy[1].oddzial_id = "2";
    assert.equal((await call("Lekarz", "/3")).status, 404);
    assert.ok(audyt.some(p => p[0] === "REALIZACJA_ZALECENIA"));
    assert.ok(audyt.every(p => !p[1].includes(dane.tresc)));
});
