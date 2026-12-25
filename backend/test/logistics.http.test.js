import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: zlecenia logistyczne, dostep i realizacja", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Lekarz", "Pielegniarka", "Sanitariusz", "Sanitariusz", "Lekarz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: i === 5 ? "2" : "1", aktywny: true }));
    const karta = { id: "1", oddzial_id: "1", pacjent_id: "1", data_wypisu: null };
    const badanie = { id: "1", karta_pobytu_id: "1", material_pobrany: false };
    const zlecenia = [], audyt = [];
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
        if (sql.startsWith("SELECT z.id, z.typ_badania"))
            return { rows: badanie.id === p[0] && karta.oddzial_id === p[1] ? [badanie] : [] };
        if (sql.startsWith("SELECT z.id, z.typ, z.status")) {
            const rows = zlecenia.filter(z => p[0] || p[1] === z.oddzial_id || p[2] === z.sanitariusz_id);
            return { rows: structuredClone(sql.includes("AND z.id = $4") ? rows.filter(z => z.id === p[3]) :
                rows.filter(z => (p[3] === null || p[3] === z.status) && (p[4] === null || p[4] === z.karta_pobytu_id))) };
        }
        if (sql.startsWith("INSERT INTO zlecenie_logistyczne")) {
            if (p[3] !== null && zlecenia.some(z => z.zlecenie_badania_id === p[3]))
                throw Object.assign(new Error("Duplikat"), { code: "23505", constraint: "zlecenie_logistyczne_zlecenie_badania_id_key" });
            const z = { id: String(zlecenia.length + 1), typ: p[0], priorytet_cito: p[1], sanitariusz_id: p[2],
                zlecenie_badania_id: p[3], karta_pobytu_id: p[4], oddzial_id: karta.oddzial_id, pacjent_id: karta.pacjent_id,
                status: "Zamowiony", data_realizacji: null };
            zlecenia.push(z);
            return { rows: [{ id: z.id }] };
        }
        if (sql.startsWith("UPDATE zlecenie_logistyczne SET status")) {
            const z = zlecenia.find(z => z.id === p[0] && z.status === p[1] && z.sanitariusz_id === p[3]);
            if (!z) return { rows: [] };
            z.status = p[2];
            z.data_realizacji = p[2] === "Zrealizowany" ? new Date().toISOString() : null;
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
    const base = `http://127.0.0.1:${server.address().port}/api/logistics`;
    const call = (id, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (id) headers.Authorization = "Bearer " + generujToken(pracownicy[id - 1], "12345678-1234-1234-1234-123456789abc");
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    const dane = { karta_pobytu_id: "1", sanitariusz_id: "4", typ: "Transport pacjenta", priorytet_cito: true };
    const status = (id, z, s) => call(id, "/" + z + "/status", "PATCH", { status: s });
    assert.equal((await call(null)).status, 401);
    assert.equal((await call(1, "", "POST", dane)).status, 403);
    assert.equal((await call(6, "", "POST", dane)).status, 404);
    assert.equal((await call(3, "", "POST", { ...dane, sanitariusz_id: "2" })).status, 404);
    assert.equal((await call(3, "", "POST", dane)).status, 201);
    assert.equal((await call(5, "/1")).status, 404);
    assert.equal((await call(6, "/1")).status, 404);
    const dyrektor = await (await call(1, "/1")).json();
    assert.equal(dyrektor.status, "Zamowiony");
    assert.equal("pacjent_id" in dyrektor, false);
    assert.equal((await call(1, "?karta_pobytu_id=1")).status, 403);
    assert.equal((await status(2, 1, "W_Drodze")).status, 403);
    assert.equal((await status(5, 1, "W_Drodze")).status, 404);
    assert.equal((await status(4, 1, "Zrealizowany")).status, 409);
    assert.equal((await (await status(4, 1, "W_Drodze")).json()).status, "W_Drodze");
    assert.ok((await (await status(4, 1, "Zrealizowany")).json()).data_realizacji);
    assert.equal((await status(4, 1, "W_Drodze")).status, 409);
    assert.equal((await call(2, "", "POST", { ...dane, typ: "Mycie pacjenta" })).status, 201);
    assert.equal((await status(4, 2, "Zrealizowany")).status, 200);
    const material = { ...dane, typ: "Transport materialu", zlecenie_badania_id: "1" };
    assert.equal((await call(3, "", "POST", material)).status, 409);
    badanie.material_pobrany = true;
    assert.equal((await call(3, "", "POST", material)).status, 201);
    assert.equal((await call(3, "", "POST", material)).status, 409);
    assert.equal((await (await call(4, "?status=Zrealizowany")).json()).length, 2);
    assert.equal((await (await call(5)).json()).length, 0);
    assert.ok(audyt.some(p => p[0] === "STATUS_ZLECENIA_LOGISTYCZNEGO"));
});
