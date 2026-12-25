import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: powiadomienia dla rol i potwierdzanie alertu krytycznego", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Lekarz", "Ordynator", "Pielegniarka", "Oddzialowa", "Sanitariusz", "Sanitariusz", "Lekarz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: i >= 6 ? "2" : "1", aktywny: true }));
    const alert = { id: "1", karta_pobytu_id: "1", typ_badania: "Test", data: new Date().toISOString(), data_odczytu_alertu: null };
    const audyt = [];
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1] && x.aktywny) };
        if (sql.includes("FROM pracownik WHERE")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("SELECT z.id, z.karta_pobytu_id, z.typ_badania"))
            return { rows: p[0] === "2" && p[1] === "1" && !alert.data_odczytu_alertu ? [alert] : [] };
        if (sql.startsWith("UPDATE zlecenie_badania z SET data_odczytu_alertu")) {
            if (p[0] !== "1" || p[1] !== "2" || p[2] !== "1") return { rows: [] };
            alert.data_odczytu_alertu ??= new Date().toISOString();
            return { rows: [{ id: alert.id, data_odczytu_alertu: alert.data_odczytu_alertu }] };
        }
        if (sql.startsWith("SELECT k.id, k.data_przyjecia"))
            return { rows: p[0] === "1" ? [{ id: "2", lozko_id: "3" }] : [] };
        if (sql.startsWith("SELECT l.id, l.numer AS lozko_numer"))
            return { rows: p[0] === "1" ? [{ id: p[1] ? "4" : "5" }] : [] };
        if (sql.startsWith("SELECT z.id, l.nazwa, z.ilosc"))
            return { rows: p[0] === "1" ? [{ id: "6", nazwa: "Test" }] : [] };
        if (sql.startsWith("SELECT id, nazwa, ilosc_na_stanie"))
            return { rows: p[0] === "1" ? [{ id: "7", ilosc_na_stanie: 1 }] : [] };
        if (sql.startsWith("SELECT id, typ AS typ_zlecenia"))
            return { rows: p[0] === "6" ? [{ id: "8", typ_zlecenia: "Transport pacjenta" }] : [] };
        if (sql.startsWith("SELECT z.id, z.typ AS typ_zlecenia"))
            return { rows: p[0] === "1" ? [{ id: "8", typ_zlecenia: "Transport pacjenta" }] : [] };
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
    const base = `http://127.0.0.1:${server.address().port}/api/notifications`;
    const call = (id, path = "", method = "GET") => {
        const headers = {};
        if (id) headers.Authorization = "Bearer " + generujToken(pracownicy[id - 1], "12345678-1234-1234-1234-123456789abc");
        return fetch(base + path, { method, headers });
    };
    const typy = async id => (await (await call(id)).json()).map(p => p.typ);
    assert.equal((await call(null)).status, 401);
    assert.equal((await call(2)).headers.get("cache-control"), "no-store");
    assert.deepEqual(await typy(1), []);
    assert.deepEqual(await typy(2), ["WYNIK_KRYTYCZNY"]);
    assert.deepEqual(await typy(3), []);
    assert.deepEqual(await typy(4), ["PRZYJECIE_CITO", "LOZKO_GOTOWE"]);
    assert.deepEqual(await typy(5), ["PRZYJECIE_CITO", "LOZKO_GOTOWE", "NISKI_STAN_LEKOW", "OPOZNIONE_CITO"]);
    assert.deepEqual(await typy(6), ["DEZYNFEKCJA", "LEKI_DO_ODBIORU", "ZLECENIE_LOGISTYCZNE"]);
    assert.deepEqual(await typy(7), []);
    assert.deepEqual(await typy(8), []);
    const path = "/critical-results/1/read";
    assert.equal((await call(4, path, "PATCH")).status, 403);
    assert.equal((await call(3, path, "PATCH")).status, 404);
    assert.equal((await call(8, path, "PATCH")).status, 404);
    assert.equal((await call(2, "/critical-results/0/read", "PATCH")).status, 400);
    const ack = await (await call(2, path, "PATCH")).json();
    assert.ok(ack.data_odczytu_alertu);
    assert.deepEqual(await typy(2), []);
    assert.equal((await (await call(2, path, "PATCH")).json()).data_odczytu_alertu, ack.data_odczytu_alertu);
    assert.ok(audyt.some(p => p[0] === "ODCZYT_ALERTU_KRYTYCZNEGO"));
});
