import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: planowanie zabiegow, decyzja sali R, uprawnienia", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Lekarz", "Ordynator", "Pielegniarka", "Oddzialowa", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: "1", aktywny: true }));
    const karta = { id: "1", oddzial_id: "1", pacjent_id: "1", data_wypisu: null };
    const zabiegi = [], audyt = [];
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1]) };
        if (sql.includes("FROM pracownik WHERE oddzial_id")) return { rows: [{ id: "3" }] };
        if (sql.includes("FROM pracownik")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("SELECT k.id FROM karta_pobytu") || sql.startsWith("SELECT k.*"))
            return { rows: karta.id === p[0] && karta.oddzial_id === p[1] ? [karta] : [] };
        if (sql.startsWith("SELECT $1::timestamp")) return { rows: [{ przyszly: new Date(p[0]) > new Date() }] };
        if (sql.startsWith("SELECT z.id")) {
            const rows = sql.includes("WHERE z.id") ?
                zabiegi.filter(z => z.id === p[0] && z.oddzial_id === p[1]) :
                zabiegi.filter(z => z.oddzial_id === p[0] && (p[1] === null || z.karta_pobytu_id === p[1]) &&
                    (!p[2] || (z.wymaga_sali_r && !z.sala_r_zaakceptowana && !z.sala_r_odrzucona)));
            return { rows: structuredClone(rows) };
        }
        if (sql.startsWith("INSERT INTO zabieg_operacyjny")) {
            if (zabiegi.some(z => z.termin === p[1]))
                throw Object.assign(new Error("unique"), { code: "23505", constraint: "uq_zabieg_termin" });
            const z = { id: String(zabiegi.length + 1), nazwa_procedury: p[0], termin: p[1], wymaga_sali_r: p[2],
                karta_pobytu_id: p[3], ordynator_id: p[4], oddzial_id: karta.oddzial_id,
                sala_r_zaakceptowana: false, sala_r_odrzucona: false };
            zabiegi.push(z);
            return { rows: [{ id: z.id }] };
        }
        if (sql.startsWith("UPDATE zabieg_operacyjny SET nazwa_procedury")) {
            Object.assign(zabiegi.find(z => z.id === p[0]), { nazwa_procedury: p[1], termin: p[2], wymaga_sali_r: p[3],
                sala_r_zaakceptowana: false, sala_r_odrzucona: false, ordynator_id: p[4] });
            return { rows: [] };
        }
        if (sql.startsWith("UPDATE zabieg_operacyjny SET sala_r_zaakceptowana")) {
            Object.assign(zabiegi.find(z => z.id === p[0]), { sala_r_zaakceptowana: p[1], sala_r_odrzucona: !p[1], ordynator_id: p[2] });
            return { rows: [] };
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
    const base = `http://127.0.0.1:${server.address().port}/api/surgeries`;
    const call = (rola, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (rola) headers.Authorization = "Bearer " + generujToken(
            { id: String(role.indexOf(rola) + 1), rola }, "12345678-1234-1234-1234-123456789abc",
        );
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    const dane = { karta_pobytu_id: "1", nazwa_procedury: "Zabieg", termin: "2099-12-01T10:00", wymaga_sali_r: true };
    const { karta_pobytu_id, ...edycja } = dane;
    assert.equal((await call(null)).status, 401);
    for (const rola of role) {
        const r = await call(rola);
        assert.equal(r.status, ["Dyrektor", "Sanitariusz"].includes(rola) ? 403 : 200);
        assert.equal(r.headers.get("cache-control"), "no-store");
    }
    assert.equal((await call("Lekarz", "", "POST", { ...dane, karta_pobytu_id: "2" })).status, 404);
    assert.equal((await call("Pielegniarka", "", "POST", dane)).status, 403);
    const r = await call("Lekarz", "", "POST", dane);
    assert.equal(r.status, 201);
    assert.equal((await r.json()).ordynator_id, "3");
    assert.equal((await call("Lekarz", "", "POST", dane)).status, 409);
    assert.equal((await (await call("Ordynator", "?oczekujace=true")).json()).length, 1);
    const approval = "/1/room-r/approval";
    assert.equal((await call("Lekarz", approval, "PATCH", { zaakceptowana: true })).status, 403);
    assert.equal((await (await call("Ordynator", approval, "PATCH", { zaakceptowana: false })).json()).sala_r_odrzucona, true);
    assert.equal((await call("Ordynator", approval, "PATCH", { zaakceptowana: true })).status, 409);
    assert.equal((await call("Lekarz", "/1", "PATCH", { ...edycja, termin: "2099-12-01T11:00" })).status, 200);
    assert.equal((await (await call("Ordynator", approval, "PATCH", { zaakceptowana: true })).json()).sala_r_zaakceptowana, true);
    assert.equal((await (await call("Pielegniarka", "/1")).json()).sala_r_zaakceptowana, true);
    pracownicy[1].oddzial_id = "2";
    assert.equal((await call("Lekarz", "/1")).status, 404);
    assert.ok(audyt.some(p => p[0] === "AKCEPTACJA_SALI_R"));
});
