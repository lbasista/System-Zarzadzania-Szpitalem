import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: lozka, dostepnosc i cykl dezynfekcji", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Ordynator", "Lekarz", "Oddzialowa", "Pielegniarka", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: "1", aktywny: true }));
    const sale = [
        { id: "1", oddzial_id: "1", wylaczona_z_uzytku: false },
        { id: "2", oddzial_id: "1", wylaczona_z_uzytku: true },
        { id: "3", oddzial_id: "2", wylaczona_z_uzytku: false },
    ];
    const lozka = [
        ["1", "1", "Zajete"], ["2", "1", "Wolne"], ["3", "1", "Do_Dezynfekcji"],
        ["4", "2", "Wolne"], ["5", "3", "Wolne"], ["6", "1", "Wolne"],
        ["7", "1", "Wylaczone"], ["8", "1", "Zajete"], ["9", "1", "Do_Dezynfekcji"],
    ].map(([id, sala_id, status]) => ({ id, numer: id, sala_id, status, dezynfekcja_zakonczona: false }));
    const pobyty = new Set(["1", "6", "9"]);
    const wstrzymane = new Set(["2"]);
    const audyt = [], log = [];
    let snapshot, bladAudytu = false, zmienionyAutor = null;
    const wynik = rows => ({ rows: structuredClone(rows) });
    const konflikt = () => Object.assign(new Error("unique"), { code: "23505", constraint: "uq_lozko_numer" });
    const odczyt = l => {
        const s = sale.find(x => x.id === l.sala_id);
        return { ...l, oddzial_id: s.oddzial_id, sala_wylaczona: s.wylaczona_z_uzytku,
            przyjecia_wstrzymane: wstrzymane.has(s.oddzial_id),
            dostepne: l.status === "Wolne" && !s.wylaczona_z_uzytku &&
                !wstrzymane.has(s.oddzial_id) && !pobyty.has(l.id) };
    };
    const query = async (sql, p = []) => {
        log.push(sql);
        if (sql.includes("UPDATE sesja s"))
            return wynik(pracownicy.filter(x => x.id === p[1]));
        if (sql === "BEGIN") {
            snapshot = { lozka: structuredClone(lozka), audyt: structuredClone(audyt) };
            return wynik([]);
        }
        if (sql === "COMMIT") return wynik([]);
        if (sql === "ROLLBACK") {
            lozka.splice(0, lozka.length, ...snapshot.lozka);
            audyt.splice(0, audyt.length, ...snapshot.audyt);
            return wynik([]);
        }
        if (sql.includes("FROM pracownik"))
            return wynik(pracownicy.filter(x => x.id === p[0]).map(x => zmienionyAutor ? { ...x, ...zmienionyAutor } : x));
        if (sql.startsWith("WITH dane AS"))
            return wynik(lozka.map(odczyt).filter(l =>
                (p[0] === null || l.oddzial_id === p[0]) &&
                (p[1] === null || l.sala_id === p[1]) &&
                (p[2] === null || l.status === p[2]) &&
                (p[3] === null || l.dostepne === p[3]) &&
                (p[4] === null || l.dezynfekcja_zakonczona === p[4])));
        if (sql.startsWith("SELECT l.id"))
            return wynik(lozka.map(odczyt).filter(l => l.id === p[0] && (p[1] === null || l.oddzial_id === p[1])));
        if (sql.startsWith("SELECT l.sala_id"))
            return wynik(lozka.map(odczyt).filter(l => l.id === p[0] && l.oddzial_id === p[1]).map(l => ({ sala_id: l.sala_id })));
        if (sql.includes("FROM sala WHERE id"))
            return wynik(sale.filter(s => s.id === p[0] && s.oddzial_id === p[1]));
        if (sql.includes("FROM lozko WHERE id"))
            return wynik(lozka.filter(l => l.id === p[0] && l.sala_id === p[1]));
        if (sql.startsWith("SELECT EXISTS"))
            return wynik([{ aktywny: pobyty.has(p[0]) }]);
        if (sql.startsWith("INSERT INTO lozko")) {
            if (lozka.some(l => l.sala_id === p[1] && l.numer === p[0])) throw konflikt();
            const l = { id: String(lozka.length + 1), numer: p[0], sala_id: p[1],
                status: "Do_Dezynfekcji", dezynfekcja_zakonczona: false };
            lozka.push(l);
            return wynik([l]);
        }
        if (sql.startsWith("UPDATE lozko")) {
            const l = lozka.find(x => x.id === p[0]);
            if (sql.includes("SET numer")) {
                if (lozka.some(x => x.id !== l.id && x.sala_id === l.sala_id && x.numer === p[1])) throw konflikt();
                l.numer = p[1];
            } else Object.assign(l, { status: p[1], dezynfekcja_zakonczona: p[2] });
            return wynik([l]);
        }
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
    const base = `http://127.0.0.1:${server.address().port}/api/beds`;
    const call = (rola, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (rola) headers.Authorization = "Bearer " + generujToken(
            { id: String(role.indexOf(rola) + 1), rola }, "12345678-1234-1234-1234-123456789abc",
        );
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    const status = (rola, id, status) => call(rola, `/${id}/status`, "PATCH", { status });
    const dezynfekcja = (rola, id) => call(rola, `/${id}/disinfection`, "PATCH", { dezynfekcja_zakonczona: true });
    const dane = { numer: "10", sala_id: "1" };
    assert.equal((await call(null)).status, 401);
    for (const rola of role) {
        const r = await call(rola);
        assert.equal(r.status, 200);
        const szeroki = role.indexOf(rola) < 3;
        assert.equal((await r.json()).length, szeroki ? 9 : 8);
        assert.equal((await call(rola, "/5")).status, szeroki ? 200 : 404);
        assert.equal((await call(rola, "?oddzial_id=2")).status, szeroki ? 200 : 403);
        if (rola !== "Oddzialowa") {
            assert.equal((await call(rola, "", "POST", dane)).status, 403);
            assert.equal((await call(rola, "/2", "PATCH", { numer: "N" })).status, 403);
        }
        if (!["Oddzialowa", "Pielegniarka"].includes(rola))
            assert.equal((await status(rola, "2", "Do_Dezynfekcji")).status, 403);
        if (rola !== "Sanitariusz")
            assert.equal((await dezynfekcja(rola, "3")).status, 403);
    }
    const ids = async (rola, path) => (await (await call(rola, path)).json()).map(l => l.id);
    assert.deepEqual(await ids("Lekarz", "?dostepne=true"), ["2"]);
    assert.deepEqual(await ids("Lekarz", "?sala_id=2&status=Wolne&dostepne=false"), ["4"]);
    assert.equal((await call("Lekarz", "?sala_id=1&sala_id=2")).status, 400);
    assert.equal((await call("Lekarz", "/99")).status, 404);
    assert.equal((await call("Oddzialowa", "", "POST", { ...dane, sala_id: "3" })).status, 404);
    assert.equal((await call("Oddzialowa", "", "POST", { ...dane, numer: "2" })).status, 409);
    const r = await call("Oddzialowa", "", "POST", dane);
    assert.equal(r.status, 201);
    const nowa = await r.json();
    assert.equal(nowa.id, "10");
    assert.equal(nowa.status, "Do_Dezynfekcji");
    assert.equal(nowa.dostepne, false);
    assert.equal((await call("Oddzialowa", "/10", "PATCH", { numer: "2" })).status, 409);
    assert.equal((await call("Oddzialowa", "/1", "PATCH", { numer: "N" })).status, 409);
    assert.equal((await call("Oddzialowa", "/6", "PATCH", { numer: "N" })).status, 409);
    assert.equal((await call("Oddzialowa", "/10", "PATCH", { numer: "10A" })).status, 200);
    assert.equal((await status("Pielegniarka", "2", "Zajete")).status, 400);
    assert.equal((await status("Pielegniarka", "1", "Do_Dezynfekcji")).status, 409);
    assert.equal((await status("Oddzialowa", "8", "Wylaczone")).status, 409);
    assert.equal((await status("Pielegniarka", "2", "Wylaczone")).status, 403);
    assert.equal((await status("Pielegniarka", "7", "Do_Dezynfekcji")).status, 403);
    assert.equal((await status("Oddzialowa", "5", "Wylaczone")).status, 404);
    assert.equal((await status("Oddzialowa", "6", "Wylaczone")).status, 409);
    assert.equal((await dezynfekcja("Sanitariusz", "9")).status, 409);
    assert.equal((await dezynfekcja("Sanitariusz", "2")).status, 409);
    assert.equal((await status("Pielegniarka", "3", "Wolne")).status, 409);
    assert.equal((await dezynfekcja("Sanitariusz", "5")).status, 404);
    zmienionyAutor = { oddzial_id: "2" };
    assert.equal((await dezynfekcja("Sanitariusz", "3")).status, 404);
    zmienionyAutor = { rola: "Pielegniarka" };
    assert.equal((await dezynfekcja("Sanitariusz", "3")).status, 403);
    zmienionyAutor = null;
    log.length = 0;
    const zakonczona = await dezynfekcja("Sanitariusz", "3");
    assert.equal(zakonczona.status, 200);
    assert.equal((await zakonczona.json()).dezynfekcja_zakonczona, true);
    const blokadaSali = log.findIndex(s => s.includes("FROM sala WHERE id") && s.endsWith("FOR UPDATE"));
    const blokadaLozka = log.findIndex(s => s.includes("FROM lozko WHERE id") && s.endsWith("FOR UPDATE"));
    assert.ok(blokadaSali >= 0 && blokadaLozka > blokadaSali);
    assert.deepEqual(await ids("Pielegniarka", "?status=Do_Dezynfekcji&dezynfekcja_zakonczona=true"), ["3"]);
    assert.equal(odczyt(lozka[2]).dostepne, false);
    const liczbaAudytow = audyt.length;
    assert.equal((await dezynfekcja("Sanitariusz", "3")).status, 200);
    assert.equal(audyt.length, liczbaAudytow);
    assert.equal((await status("Pielegniarka", "3", "Do_Dezynfekcji")).status, 200);
    assert.equal(lozka[2].dezynfekcja_zakonczona, false);
    assert.equal((await status("Pielegniarka", "3", "Wolne")).status, 409);
    assert.equal((await dezynfekcja("Sanitariusz", "3")).status, 200);
    bladAudytu = true;
    assert.equal((await status("Pielegniarka", "3", "Wolne")).status, 500);
    assert.equal(lozka[2].status, "Do_Dezynfekcji");
    assert.equal(lozka[2].dezynfekcja_zakonczona, true);
    bladAudytu = false;
    const wolne = await status("Pielegniarka", "3", "Wolne");
    assert.equal(wolne.status, 200);
    assert.equal((await wolne.json()).dostepne, true);
    assert.equal(lozka[2].dezynfekcja_zakonczona, false);
    assert.equal((await status("Oddzialowa", "3", "Wylaczone")).status, 200);
    assert.equal((await status("Oddzialowa", "3", "Wolne")).status, 409);
    assert.equal((await status("Oddzialowa", "3", "Do_Dezynfekcji")).status, 200);
    assert.equal((await status("Pielegniarka", "8", "Do_Dezynfekcji")).status, 200);
    assert.equal((await call("Oddzialowa", "/10", "DELETE")).status, 404);
    assert.ok(audyt.some(p => p[0] === "ZAKONCZENIE_DEZYNFEKCJI" && p[2] === "6"));
    assert.ok(audyt.every(p => JSON.parse(p[1]).aktualna.id));
});
