import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: pracownicy i uprawnienia", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const dyrektor = { id: "1", imie: "Jan", nazwisko: "Demo", email: "dyr@zszs.pl",
        login: "dyr", rola: "Dyrektor", nr_pwz: null, oddzial_id: "1", aktywny: true };
    const pracownicy = [dyrektor];
    const audyt = [];
    let hash;
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s"))
            return { rows: p[1] === "1" ? [dyrektor] : [{ id: "2", rola: "Lekarz", oddzial_id: "1" }] };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql) || sql.startsWith("LOCK TABLE")) return { rows: [] };
        if (sql.includes("count(*)")) return { rows: [{ liczba: pracownicy.filter(x => x.aktywny && x.rola === "Dyrektor").length }] };
        if (sql.startsWith("SELECT") && sql.includes("FROM pracownik"))
            return { rows: p.length ? pracownicy.filter(x => x.id === p[0]) : pracownicy };
        if (sql.startsWith("INSERT INTO pracownik")) {
            hash = p[7];
            const nowy = { id: String(pracownicy.length + 1), imie: p[0], nazwisko: p[1], email: p[2], login: p[3],
                rola: p[4], nr_pwz: p[5], oddzial_id: p[6], aktywny: true };
            pracownicy.push(nowy);
            return { rows: [nowy] };
        }
        if (sql.startsWith("UPDATE pracownik")) {
            const x = pracownicy.find(x => x.id === p[0]);
            if (sql.includes("SET aktywny")) x.aktywny = p[1];
            else if (sql.includes("SET haslo_hash")) hash = p[1];
            else Object.assign(x, { imie: p[1], nazwisko: p[2], email: p[3], login: p[4],
                rola: p[5], nr_pwz: p[6], oddzial_id: p[7] });
            return { rows: [x] };
        }
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        throw new Error("Nieoczekiwane zapytanie");
    };
    const oryginalQuery = pool.query, oryginalConnect = pool.connect;
    pool.query = query;
    pool.connect = async () => ({ query, release() {} });
    const server = app.listen(0, "127.0.0.1");
    t.after(async () => {
        pool.query = oryginalQuery;
        pool.connect = oryginalConnect;
        await new Promise(resolve => server.close(resolve));
        await pool.end();
    });
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    const base = `http://127.0.0.1:${server.address().port}/api/employees`;
    const call = (path = "", method = "GET", body, rola = "Dyrektor") => {
        const headers = { "Content-Type": "application/json" };
        if (rola) headers.Authorization = "Bearer " + generujToken(
            { id: rola === "Dyrektor" ? "1" : "2", rola }, "12345678-1234-1234-1234-123456789abc",
        );
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    assert.equal((await call("", "GET", undefined, null)).status, 401);
    assert.equal((await call("", "GET", undefined, "Lekarz")).status, 403);
    assert.equal((await call()).status, 200);
    assert.equal((await call("/99")).status, 404);
    assert.equal((await call("/0")).status, 400);
    assert.equal((await call("/1/status", "PATCH", { aktywny: false })).status, 409);
    assert.equal((await call("/1", "PATCH", { rola: "Sanitariusz" })).status, 409);
    const dane = { imie: "Anna", nazwisko: "Demo", email: "anna@zszs.pl", login: "anna",
        rola: "Lekarz", nr_pwz: "1234567", oddzial_id: "1", haslo: "haslo123" };
    assert.equal((await call("", "POST", { ...dane, nr_pwz: null })).status, 400);
    const odpowiedz = await call("", "POST", dane);
    assert.equal(odpowiedz.status, 201);
    const nowy = await odpowiedz.json();
    assert.equal(nowy.haslo_hash, undefined);
    assert.equal(nowy.haslo, undefined);
    assert.equal(bcrypt.getRounds(hash), 12);
    assert.equal(await bcrypt.compare(dane.haslo, hash), true);
    assert.equal((await call("/2", "PATCH", { nazwisko: "Nowak" })).status, 200);
    assert.equal((await call("/2/status", "PATCH", { aktywny: false })).status, 200);
    assert.equal((await call("/2/status", "PATCH", { aktywny: true })).status, 200);
    assert.equal((await call("/2/password", "PATCH", { haslo: "nowehaslo123" })).status, 204);
    assert.equal(await bcrypt.compare("nowehaslo123", hash), true);
    assert.equal(audyt.length, 5);
    assert.ok(audyt.every(p => !p[1].includes("haslo") && !p[1].includes(hash)));
});
