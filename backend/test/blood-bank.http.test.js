import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: zamowienia krwi i dostep tylko do wlasnego oddzialu", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Lekarz", "Ordynator", "Lekarz", "Pielegniarka", "Dyrektor", "Sanitariusz", "Lekarz"];
    const pracownicy = role.map((rola, i) => ({
        id: String(i + 1), rola, oddzial_id: i === 2 ? "2" : "1", aktywny: i !== 6,
    }));
    const zamowienia = [], audyt = [];
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s"))
            return { rows: pracownicy.filter(x => x.id === p[1] && x.aktywny) };
        if (sql.includes("FROM pracownik WHERE"))
            return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("INSERT INTO zamowienie_krwi")) {
            const z = { id: String(zamowienia.length + 1), grupa_krwi: p[0], ilosc: p[1],
                oddzial_id: p[2], pracownik_id: p[3], data_zamowienia: new Date().toISOString() };
            zamowienia.push(z);
            return { rows: [z] };
        }
        if (sql.startsWith("SELECT id, grupa_krwi")) {
            return { rows: sql.includes("WHERE id = $1") ?
                zamowienia.filter(z => z.id === p[0] && z.oddzial_id === p[1]) :
                zamowienia.filter(z => z.oddzial_id === p[0]).reverse() };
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
    const base = `http://127.0.0.1:${server.address().port}/api/blood-bank`;
    const call = (id, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (id) headers.Authorization = "Bearer " + generujToken(pracownicy[id - 1], "12345678-1234-1234-1234-123456789abc");
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    const dane = { grupa_krwi: "A+", ilosc: 2 };
    assert.equal((await call(null)).status, 401);
    assert.equal((await call(7)).status, 401);
    for (const id of [4, 5, 6]) {
        assert.equal((await call(id)).status, 403);
        assert.equal((await call(id, "", "POST", dane)).status, 403);
    }
    assert.equal((await call(1, "", "POST", { ...dane, oddzial_id: 2 })).status, 400);
    assert.equal((await call(1, "", "POST", { ...dane, grupa_krwi: "X" })).status, 400);
    assert.equal((await call(1, "", "POST", { ...dane, ilosc: 0 })).status, 400);
    const odpowiedz = await call(1, "", "POST", dane);
    assert.equal(odpowiedz.status, 201);
    const z = await odpowiedz.json();
    assert.equal(z.oddzial_id, "1");
    assert.equal(z.pracownik_id, "1");
    assert.equal(z.grupa_krwi, "A+");
    assert.equal(z.ilosc, 2);
    assert.equal((await call(2, "/1")).status, 200);
    assert.equal((await call(3, "/1")).status, 404);
    assert.equal((await call(1, "/0")).status, 400);
    assert.equal((await call(1, "/999")).status, 404);
    assert.equal((await call(2, "", "POST", { grupa_krwi: "AB-", ilosc: 1 })).status, 201);
    assert.equal((await call(3, "", "POST", { grupa_krwi: "0+", ilosc: 3 })).status, 201);
    assert.deepEqual((await (await call(1)).json()).map(z => z.id), ["2", "1"]);
    assert.deepEqual((await (await call(3)).json()).map(z => z.id), ["3"]);
    assert.equal(audyt.length, 3);
    assert.ok(audyt.every(p => p[0] === "ZAMOWIENIE_KRWI"));
});
