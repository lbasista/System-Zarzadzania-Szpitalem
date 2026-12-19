import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: sale, zakres oddzialu i bezpieczna zmiana statusu", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Ordynator", "Lekarz", "Oddzialowa", "Pielegniarka", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: "1", aktywny: true }));
    pracownicy.push({ id: "7", rola: "Oddzialowa", oddzial_id: null, aktywny: true });
    const sale = [
        { id: "1", numer: "101", typ_sali: "Chorych", oddzial_id: "1", wylaczona_z_uzytku: false },
        { id: "2", numer: "201", typ_sali: "Chorych", oddzial_id: "2", wylaczona_z_uzytku: false },
        { id: "3", numer: "102", typ_sali: "Chorych", oddzial_id: "1", wylaczona_z_uzytku: false },
    ];
    const lozka = [{ id: "1", sala_id: "1", status: "Zajete" }, { id: "2", sala_id: "3", status: "Wolne" }];
    const pobyty = new Set(["3"]);
    const audyt = [], log = [];
    let snapshot, bladAudytu = false, zmienionyAutor = null;
    const wynik = rows => ({ rows: structuredClone(rows) });
    const konflikt = () => Object.assign(new Error("unique"), { code: "23505", constraint: "uq_sala_numer" });
    const query = async (sql, p = []) => {
        log.push(sql);
        if (sql.includes("UPDATE sesja s"))
            return wynik(pracownicy.filter(x => x.id === p[1] && x.aktywny));
        if (sql === "BEGIN") {
            snapshot = { sale: structuredClone(sale), audyt: structuredClone(audyt) };
            return wynik([]);
        }
        if (sql === "COMMIT") return wynik([]);
        if (sql === "ROLLBACK") {
            sale.splice(0, sale.length, ...snapshot.sale);
            audyt.splice(0, audyt.length, ...snapshot.audyt);
            return wynik([]);
        }
        if (sql.includes("FROM pracownik"))
            return wynik(pracownicy.filter(x => x.id === p[0]).map(x => zmienionyAutor ? { ...x, ...zmienionyAutor } : x));
        if (sql.includes("FROM sala")) {
            if (sql.includes("WHERE id ="))
                return wynik(sale.filter(x => x.id === p[0] && (p[1] === null || x.oddzial_id === p[1])));
            return wynik(sale.filter(x => p[0] === null || x.oddzial_id === p[0]));
        }
        if (sql.startsWith("INSERT INTO sala")) {
            if (!["1", "2"].includes(p[2]))
                throw Object.assign(new Error("foreign key"), { code: "23503", constraint: "sala_oddzial_id_fkey" });
            if (sale.some(s => s.numer === p[0] && s.oddzial_id === p[2])) throw konflikt();
            const sala = { id: String(sale.length + 1), numer: p[0], typ_sali: p[1], oddzial_id: p[2], wylaczona_z_uzytku: false };
            sale.push(sala);
            return wynik([sala]);
        }
        if (sql.startsWith("UPDATE sala")) {
            const sala = sale.find(x => x.id === p[0]);
            if (sql.includes("SET numer")) {
                if (sale.some(s => s.id !== sala.id && s.numer === p[1] && s.oddzial_id === sala.oddzial_id))
                    throw konflikt();
                Object.assign(sala, { numer: p[1], typ_sali: p[2] });
            } else sala.wylaczona_z_uzytku = p[1];
            return wynik([sala]);
        }
        if (sql.includes("FROM lozko")) return wynik(lozka.filter(x => x.sala_id === p[0]));
        if (sql.includes("FROM karta_pobytu")) return wynik([{ aktywny: pobyty.has(p[0]) }]);
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            if (bladAudytu) throw new Error("awaria audytu");
            audyt.push(p);
            return wynik([]);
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
    const base = `http://127.0.0.1:${server.address().port}/api/rooms`;
    const call = (rola, path = "", method = "GET", body, id = String(role.indexOf(rola) + 1)) => {
        const headers = { "Content-Type": "application/json" };
        if (rola) headers.Authorization = "Bearer " + generujToken(
            { id, rola }, "12345678-1234-1234-1234-123456789abc",
        );
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    const dane = { numer: "103", typ_sali: "Chorych", oddzial_id: "1" };
    const status = { wylaczona_z_uzytku: true };
    assert.equal((await call(null)).status, 401);
    for (const rola of role) {
        const r = await call(rola);
        assert.equal(r.status, 200);
        const szeroki = role.indexOf(rola) < 3;
        assert.equal((await r.json()).length, szeroki ? 3 : 2);
        assert.equal((await call(rola, "/2")).status, szeroki ? 200 : 404);
        const filtrowane = await call(rola, "?oddzial_id=2");
        assert.equal(filtrowane.status, szeroki ? 200 : 403);
        if (szeroki) assert.deepEqual((await filtrowane.json()).map(s => s.id), ["2"]);
        if (rola !== "Dyrektor") {
            assert.equal((await call(rola, "", "POST", dane)).status, 403);
            assert.equal((await call(rola, "/1", "PATCH", { numer: "N" })).status, 403);
        }
        if (rola !== "Oddzialowa")
            assert.equal((await call(rola, "/3/status", "PATCH", status)).status, 403);
    }
    assert.equal((await call("Oddzialowa", "", "GET", undefined, "7")).status, 403);
    assert.equal((await call("Oddzialowa", "/3/status", "PATCH", status, "7")).status, 403);
    assert.equal((await call("Dyrektor", "?oddzial_id=1&oddzial_id=2")).status, 400);
    assert.equal((await call("Dyrektor", "/0")).status, 400);
    assert.equal((await call("Dyrektor", "/99")).status, 404);
    assert.equal((await call("Dyrektor", "", "POST", { ...dane, oddzial_id: "9" })).status, 400);
    assert.equal((await call("Dyrektor", "", "POST", { ...dane, numer: "101" })).status, 409);
    const r = await call("Dyrektor", "", "POST", dane);
    assert.equal(r.status, 201);
    assert.deepEqual(await r.json(), { id: "4", ...dane, wylaczona_z_uzytku: false });
    assert.equal((await call("Dyrektor", "/4", "PATCH", { numer: "101" })).status, 409);
    assert.equal((await call("Dyrektor", "/4", "PATCH", { oddzial_id: "2" })).status, 400);
    assert.equal((await call("Dyrektor", "/4", "PATCH", { wylaczona_z_uzytku: true })).status, 400);
    const edycja = await call("Dyrektor", "/4", "PATCH", { typ_sali: "Pooperacyjna" });
    assert.equal(edycja.status, 200);
    assert.equal((await edycja.json()).typ_sali, "Pooperacyjna");
    assert.equal((await call("Oddzialowa", "/2/status", "PATCH", status)).status, 404);
    assert.equal((await call("Oddzialowa", "/1/status", "PATCH", status)).status, 409);
    assert.equal((await call("Oddzialowa", "/3/status", "PATCH", status)).status, 409);
    assert.equal(sale[2].wylaczona_z_uzytku, false);
    pobyty.clear();
    zmienionyAutor = { oddzial_id: "2" };
    assert.equal((await call("Oddzialowa", "/3/status", "PATCH", status)).status, 404);
    zmienionyAutor = { rola: "Pielegniarka" };
    assert.equal((await call("Oddzialowa", "/3/status", "PATCH", status)).status, 403);
    zmienionyAutor = { aktywny: false };
    assert.equal((await call("Oddzialowa", "/3/status", "PATCH", status)).status, 403);
    zmienionyAutor = null;
    log.length = 0;
    const wylaczenie = await call("Oddzialowa", "/3/status", "PATCH", status);
    assert.equal(wylaczenie.status, 200);
    assert.equal((await wylaczenie.json()).wylaczona_z_uzytku, true);
    const blokadaSali = log.findIndex(s => s.includes("FROM sala") && s.endsWith("FOR UPDATE"));
    const blokadaLozek = log.findIndex(s => s.includes("FROM lozko") && s.endsWith("FOR UPDATE"));
    assert.ok(blokadaSali >= 0 && blokadaLozek > blokadaSali);
    assert.equal(lozka[1].status, "Wolne");
    assert.equal((await call("Oddzialowa", "/3/status", "PATCH", status)).status, 200);
    bladAudytu = true;
    assert.equal((await call("Oddzialowa", "/3/status", "PATCH", { wylaczona_z_uzytku: false })).status, 500);
    assert.equal(sale[2].wylaczona_z_uzytku, true);
    bladAudytu = false;
    assert.equal((await call("Oddzialowa", "/3/status", "PATCH", { wylaczona_z_uzytku: false })).status, 200);
    assert.equal(sale[2].wylaczona_z_uzytku, false);
    assert.deepEqual(audyt.map(p => p[0]), ["DODANIE_SALI", "EDYCJA_SALI", "WYLACZENIE_SALI", "WLACZENIE_SALI"]);
    assert.equal(JSON.parse(audyt[2][1]).poprzednia.wylaczona_z_uzytku, false);
    assert.equal(JSON.parse(audyt[2][1]).aktualna.wylaczona_z_uzytku, true);
});
