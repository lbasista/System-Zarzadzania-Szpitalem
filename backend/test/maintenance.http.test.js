import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: zglaszanie, sledzenie i aktualizacja awarii", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Ordynator", "Sanitariusz", "Sanitariusz", "Lekarz", "Pielegniarka"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: i === 3 ? "2" : "1", aktywny: true }));
    const zgloszenia = [{ id: "1", opis: "Usterka demo", lokalizacja: "Sala 101", status: "Zgloszona", pracownik_id: "6" }];
    const audyt = [];
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1] && x.aktywny) };
        if (sql.includes("FROM pracownik WHERE")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("SELECT z.id, z.opis")) {
            const rows = zgloszenia.map(z => ({ ...z, oddzial_id: pracownicy.find(x => x.id === z.pracownik_id).oddzial_id }))
                .filter(z => p[0] || z.oddzial_id === p[1] || z.pracownik_id === p[2]);
            return { rows: sql.includes("AND z.id = $4") ? rows.filter(z => z.id === p[3]) :
                rows.filter(z => p[3] === null || z.status === p[3]) };
        }
        if (sql.startsWith("INSERT INTO zgloszenie_awarii")) {
            const z = { id: String(zgloszenia.length + 1), opis: p[0], lokalizacja: p[1], pracownik_id: p[2],
                status: "Zgloszona", data_zgloszenia: new Date().toISOString() };
            zgloszenia.push(z);
            return { rows: [{ id: z.id }] };
        }
        if (sql.startsWith("UPDATE zgloszenie_awarii SET")) {
            const z = zgloszenia.find(z => z.id === p[0] && z.status === p[1]);
            if (!z) return { rows: [] };
            z.status = p[2];
            return { rows: [{ id: z.id }] };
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
    const base = `http://127.0.0.1:${server.address().port}/api/maintenance`;
    const call = (id, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (id) headers.Authorization = "Bearer " + generujToken(pracownicy[id - 1], "12345678-1234-1234-1234-123456789abc");
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    const dane = { opis: "Uszkodzona klamka", lokalizacja: "Sala 102" };
    assert.equal((await call(null)).status, 401);
    assert.equal((await call(5, "", "POST", dane)).status, 403);
    assert.equal((await call(1, "", "POST", dane)).status, 403);
    assert.equal((await call(2, "", "POST", { ...dane, opis: "" })).status, 400);
    const odpowiedz = await call(2, "", "POST", dane);
    assert.equal(odpowiedz.status, 201);
    const z = await odpowiedz.json();
    assert.equal(z.pracownik_id, "2");
    assert.equal(z.status, "Zgloszona");
    assert.equal((await call(3, "/2")).status, 200);
    assert.equal((await call(4, "/2")).status, 404);
    assert.equal((await call(5, "/2")).status, 404);
    assert.equal((await call(6, "/1")).status, 200);
    assert.equal((await call(3, "/2/status", "PATCH", { status: "W realizacji" })).status, 403);
    assert.equal((await call(1, "/2/status", "PATCH", { status: "Inny" })).status, 400);
    assert.equal((await (await call(1, "/2/status", "PATCH", { status: "W realizacji" })).json()).status, "W realizacji");
    assert.equal((await (await call(2, "/2")).json()).status, "W realizacji");
    assert.equal((await (await call(1, "/2/status", "PATCH", { status: "Zakonczona" })).json()).status, "Zakonczona");
    assert.equal((await call(4, "", "POST", dane)).status, 201);
    assert.equal((await (await call(1)).json()).length, 3);
    assert.equal((await (await call(2, "?status=Zakonczona")).json()).length, 1);
    assert.equal((await (await call(4)).json()).length, 1);
    assert.ok(audyt.some(p => p[0] === "DODANIE_ZGLOSZENIA_AWARII"));
    assert.ok(audyt.some(p => p[0] === "STATUS_ZGLOSZENIA_AWARII"));
});
