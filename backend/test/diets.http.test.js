import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: raport diet oddzialowej w JSON i CSV", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Lekarz", "Pielegniarka", "Oddzialowa", "Oddzialowa", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: i === 4 ? "2" : "1", aktywny: true }));
    const audyt = [];
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1] && x.aktywny) };
        if (sql.includes("FROM pracownik WHERE")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("SELECT id AS oddzial_id"))
            return { rows: [{ oddzial_id: p[0], oddzial: p[0] === "1" ? "Chirurgia" : "Oddzial pusty", data: "2026-12-25" }] };
        if (sql.startsWith("SELECT NULLIF(btrim(p.dieta)"))
            return { rows: p[0] === "1" ? [{ dieta: "Podstawowa", liczba_pacjentow: 2 }, { dieta: null, liczba_pacjentow: 1 }] : [] };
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
    const base = `http://127.0.0.1:${server.address().port}/api/diets`;
    const call = (id, path = "/report") => {
        const headers = {};
        if (id) headers.Authorization = "Bearer " + generujToken(pracownicy[id - 1], "12345678-1234-1234-1234-123456789abc");
        return fetch(base + path, { headers });
    };
    assert.equal((await call(null)).status, 401);
    for (const id of [1, 2, 3, 6]) assert.equal((await call(id)).status, 403);
    assert.equal((await call(4, "/report?oddzial_id=2")).status, 400);
    const raport = await (await call(4)).json();
    assert.equal(raport.oddzial_id, "1");
    assert.equal(raport.data, "2026-12-25");
    assert.equal(raport.liczba_pacjentow, 3);
    assert.deepEqual(raport.diety, [{ dieta: "Podstawowa", liczba_pacjentow: 2 }, { dieta: null, liczba_pacjentow: 1 }]);
    const pusty = await (await call(5)).json();
    assert.equal(pusty.oddzial_id, "2");
    assert.equal(pusty.liczba_pacjentow, 0);
    assert.deepEqual(pusty.diety, []);
    const plik = await call(4, "/report.csv");
    assert.equal(plik.status, 200);
    assert.match(plik.headers.get("content-type"), /text\/csv/);
    assert.match(plik.headers.get("content-disposition"), /diety-2026-12-25-oddzial-1\.csv/);
    const csv = await plik.text();
    assert.ok(csv.includes('"Podstawowa";"2"'));
    assert.ok(csv.includes('"Brak przypisanej diety";"1"'));
    assert.ok(audyt.every(p => p[0] === "RAPORT_DIET" && !p[1].includes("Podstawowa")));
});
