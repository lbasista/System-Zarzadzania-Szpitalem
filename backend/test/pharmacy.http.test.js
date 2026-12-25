import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: stan lekow, alerty, zamowienia i odbior", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Pielegniarka", "Oddzialowa", "Lekarz", "Sanitariusz", "Sanitariusz", "Dyrektor"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: i === 4 ? "2" : "1", aktywny: true }));
    const leki = [
        { id: "1", nazwa: "Lek testowy A", kod_atc: "A", ilosc_na_stanie: 12, prog_minimalny: 10, oddzial_id: "1" },
        { id: "2", nazwa: "Lek testowy B", kod_atc: "B", ilosc_na_stanie: 5, prog_minimalny: 10, oddzial_id: "2" },
    ];
    const zamowienia = [], audyt = [];
    const stan = l => ({ ...l, niski_stan: l.ilosc_na_stanie < l.prog_minimalny });
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1] && x.aktywny) };
        if (sql.includes("FROM pracownik WHERE")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("SELECT id, nazwa") && sql.includes(" WHERE oddzial_id = $1"))
            return { rows: leki.filter(l => l.oddzial_id === p[0] && (!p[1] || stan(l).niski_stan)).map(stan) };
        if (sql.startsWith("SELECT id, nazwa") && sql.includes(" WHERE id = $1"))
            return { rows: leki.filter(l => l.id === p[0] && l.oddzial_id === p[1]) };
        if (sql.startsWith("UPDATE lek_oddzialowy SET")) {
            const l = leki.find(x => x.id === p[0] && x.oddzial_id === p[1]);
            if (!l || l.ilosc_na_stanie + p[2] < 0 || l.ilosc_na_stanie + p[2] > 2147483647)
                return { rows: [] };
            l.ilosc_na_stanie += p[2];
            return { rows: [stan(l)] };
        }
        if (sql.startsWith("INSERT INTO zamowienie_leku")) {
            const z = { id: String(zamowienia.length + 1), lek_id: p[0], ilosc: p[1], pracownik_id: p[2], status: "Do_odbioru" };
            zamowienia.push(z);
            return { rows: [z] };
        }
        if (sql.startsWith("SELECT z.id, z.lek_id")) {
            const rows = zamowienia.map(z => ({ ...z, oddzial_id: leki.find(l => l.id === z.lek_id).oddzial_id }));
            return { rows: sql.includes("FOR UPDATE") ? rows.filter(z => z.id === p[0] && z.oddzial_id === p[1]) :
                rows.filter(z => z.oddzial_id === p[0] && (!p[1] || z.status === "Do_odbioru")) };
        }
        if (sql.startsWith("UPDATE zamowienie_leku SET")) {
            const z = zamowienia.find(z => z.id === p[0] && z.status === "Do_odbioru");
            if (!z) return { rows: [] };
            z.status = "Odebrane";
            z.odbiorca_id = p[1];
            return { rows: [z] };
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
    const base = `http://127.0.0.1:${server.address().port}/api/pharmacy`;
    const call = (id, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (id) headers.Authorization = "Bearer " + generujToken(pracownicy[id - 1], "12345678-1234-1234-1234-123456789abc");
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    assert.equal((await call(null)).status, 401);
    assert.equal((await call(6)).status, 403);
    assert.deepEqual((await (await call(1)).json()).map(l => l.id), ["1"]);
    assert.equal((await call(3, "/1/pobranie", "POST", { ilosc: 1 })).status, 403);
    assert.equal((await call(1, "/2/pobranie", "POST", { ilosc: 1 })).status, 404);
    assert.equal((await call(1, "/1/pobranie", "POST", { ilosc: 0 })).status, 400);
    assert.equal((await call(1, "/1/pobranie", "POST", { ilosc: 13 })).status, 409);
    assert.equal(leki[0].ilosc_na_stanie, 12);
    const pobranie = await call(1, "/1/pobranie", "POST", { ilosc: 3 });
    assert.equal(pobranie.status, 200);
    assert.deepEqual(await pobranie.json(), stan(leki[0]));
    assert.equal(leki[0].ilosc_na_stanie, 9);
    assert.equal((await (await call(2, "/alerty")).json()).length, 1);
    assert.equal((await call(1, "/1/zamowienia", "POST", { ilosc: 4 })).status, 403);
    assert.equal((await call(3, "/2/zamowienia", "POST", { ilosc: 4 })).status, 404);
    const zamowienie = await call(3, "/1/zamowienia", "POST", { ilosc: 4 });
    assert.equal(zamowienie.status, 201);
    assert.equal((await zamowienie.json()).status, "Do_odbioru");
    assert.equal(leki[0].ilosc_na_stanie, 9);
    assert.equal((await (await call(4, "/zamowienia")).json()).length, 1);
    assert.equal((await (await call(5, "/zamowienia")).json()).length, 0);
    assert.equal((await call(5, "/zamowienia/1/odbior", "PATCH")).status, 404);
    assert.equal((await call(3, "/zamowienia/1/odbior", "PATCH")).status, 403);
    const odbior = await call(4, "/zamowienia/1/odbior", "PATCH");
    assert.equal(odbior.status, 200);
    assert.equal((await odbior.json()).lek.ilosc_na_stanie, 13);
    assert.equal((await call(4, "/zamowienia/1/odbior", "PATCH")).status, 409);
    assert.equal(leki[0].ilosc_na_stanie, 13);
    assert.equal((await (await call(4, "/zamowienia")).json()).length, 0);
    assert.equal((await (await call(2, "/alerty")).json()).length, 0);
    assert.deepEqual(audyt.map(p => p[0]), ["POBRANIE_LEKU", "ZAMOWIENIE_LEKU", "ODBIOR_LEKU"]);
});
