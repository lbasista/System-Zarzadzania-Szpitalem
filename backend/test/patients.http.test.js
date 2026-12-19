import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: pacjenci, wyszukiwanie, uprawnienia i audyt", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Ordynator", "Lekarz", "Oddzialowa", "Pielegniarka", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: "1", aktywny: true }));
    const pacjenci = [
        { id: "1", pesel: "00000000001", imie: "A", nazwisko: "Testowy", dieta: "A" },
        { id: "2", pesel: "00000000002", imie: "B", nazwisko: "Testowy", dieta: null },
        { id: "3", pesel: "00000000003", imie: "C", nazwisko: "Inny", dieta: null },
    ];
    const pobyty = new Map([["1", "1"], ["2", "2"]]);
    const audyt = [];
    let snapshot, bladAudytu = false, zmienionyAutor = null;
    const wynik = rows => ({ rows: structuredClone(rows) });
    const filtruj = (lista, pesel, nazwisko) => lista.filter(p =>
        (pesel === null || p.pesel === pesel) &&
        (nazwisko === null || p.nazwisko.toLowerCase() === nazwisko.toLowerCase()));
    const projekcja = (p, sql, oddzial) => {
        const lokalny = pobyty.get(p.id) === oddzial;
        const wynik = { id: p.id, imie: p.imie, nazwisko: p.nazwisko };
        const kolumny = sql.split("FROM pacjent p")[0];
        if (kolumny.includes("p.pesel")) wynik.pesel = p.pesel;
        if (kolumny.includes("p.dieta")) wynik.dieta = p.dieta;
        if (sql.includes("l.lozko_id")) Object.assign(wynik, {
            oddzial_id: lokalny ? oddzial : null, sala_id: lokalny ? "1" : null,
            sala_numer: lokalny ? "101" : null, lozko_id: lokalny ? p.id : null,
            lozko_numer: lokalny ? "1" : null,
        });
        return wynik;
    };
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return wynik(pracownicy.filter(x => x.id === p[1]));
        if (sql === "BEGIN") {
            snapshot = { pacjenci: structuredClone(pacjenci), audyt: structuredClone(audyt) };
            return wynik([]);
        }
        if (sql === "COMMIT") return wynik([]);
        if (sql === "ROLLBACK") {
            pacjenci.splice(0, pacjenci.length, ...snapshot.pacjenci);
            audyt.splice(0, audyt.length, ...snapshot.audyt);
            return wynik([]);
        }
        if (sql.includes("FROM pracownik"))
            return wynik(pracownicy.filter(x => x.id === p[0]).map(x => zmienionyAutor ? { ...x, ...zmienionyAutor } : x));
        if (sql.includes("LEFT JOIN LATERAL")) {
            if (sql.includes("WHERE p.id = $3"))
                return wynik(pacjenci.filter(x => x.id === p[2] &&
                    (pobyty.get(x.id) === p[0] || (p[1] && !pobyty.has(x.id))))
                    .map(x => projekcja(x, sql, p[0])));
            return wynik(filtruj(pacjenci.filter(x => pobyty.get(x.id) === p[0]), p[1], p[2])
                .slice(p[4], p[4] + p[3]).map(x => projekcja(x, sql, p[0])));
        }
        if (sql.startsWith("SELECT p.id") && sql.includes("FROM pacjent p"))
            return wynik(filtruj(pacjenci, p[0], p[1]).slice(p[3], p[3] + p[2]).map(x => ({
                id: x.id, imie: x.imie, nazwisko: x.nazwisko, pesel: x.pesel,
            })));
        if (sql.startsWith("INSERT INTO pacjent")) {
            if (pacjenci.some(x => x.pesel === p[0]))
                throw Object.assign(new Error("unique"), { code: "23505", constraint: "pacjent_pesel_key" });
            const pacjent = { id: String(pacjenci.length + 1), pesel: p[0], imie: p[1], nazwisko: p[2], dieta: p[3] };
            pacjenci.push(pacjent);
            return wynik([pacjent]);
        }
        if (sql.startsWith("UPDATE pacjent")) {
            const pacjent = pacjenci.find(x => x.id === p[0]);
            Object.assign(pacjent, { pesel: p[1], imie: p[2], nazwisko: p[3], dieta: p[4] });
            return wynik([pacjent]);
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
    const base = `http://127.0.0.1:${server.address().port}/api/patients`;
    const call = (rola, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (rola) headers.Authorization = "Bearer " + generujToken(
            { id: String(role.indexOf(rola) + 1), rola }, "12345678-1234-1234-1234-123456789abc",
        );
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    const szukaj = (rola, dane) => call(rola, "/search", "POST", dane);
    const dane = { pesel: "90010100009", imie: "Nowy", nazwisko: "Pacjent" };
    assert.equal((await call(null)).status, 401);
    for (const rola of role) {
        const r = await call(rola);
        assert.equal(r.status, rola === "Dyrektor" ? 403 : 200);
        assert.equal(r.headers.get("cache-control"), "no-store");
        if (rola !== "Dyrektor") {
            const lista = await r.json();
            assert.deepEqual(lista.map(p => p.id), ["1"]);
            assert.equal((await call(rola, "/2")).status, 404);
            if (rola === "Sanitariusz") {
                assert.equal(lista[0].pesel, undefined);
                assert.equal(lista[0].dieta, undefined);
                assert.equal(lista[0].sala_numer, "101");
                assert.equal((await szukaj(rola, { pesel: "00000000001" })).status, 403);
            }
            const wynik = await szukaj(rola, { nazwisko: "testowy" });
            assert.equal(wynik.status, 200);
            const znalezieni = await wynik.json();
            const lekarz = ["Lekarz", "Ordynator"].includes(rola);
            assert.deepEqual(znalezieni.map(p => p.id), lekarz ? ["1", "2"] : ["1"]);
            if (lekarz) assert.equal(znalezieni[0].dieta, undefined);
            assert.equal((await call(rola, "/3")).status, lekarz ? 200 : 404);
        }
        if (!["Lekarz", "Ordynator"].includes(rola)) {
            assert.equal((await call(rola, "", "POST", dane)).status, 403);
            assert.equal((await call(rola, "/1", "PATCH", { imie: "N" })).status, 403);
        }
    }
    assert.equal((await call("Lekarz", "?pesel=00000000001")).status, 400);
    assert.equal((await szukaj("Lekarz", {})).status, 400);
    assert.equal((await szukaj("Dyrektor", { nazwisko: "Testowy" })).status, 403);
    const znaleziony = await szukaj("Lekarz", { pesel: "00000000002" });
    assert.equal((await znaleziony.json())[0].id, "2");
    assert.equal((await call("Lekarz", "/2", "PATCH", { dieta: "B" })).status, 404);
    assert.equal((await call("Lekarz", "", "POST", { ...dane, pesel: "123" })).status, 400);
    const r = await call("Lekarz", "", "POST", dane);
    assert.equal(r.status, 201);
    assert.equal((await r.json()).id, "4");
    assert.equal((await call("Ordynator", "", "POST", dane)).status, 409);
    assert.equal((await call("Lekarz", "/4")).status, 200);
    assert.equal((await call("Pielegniarka", "/4")).status, 404);
    assert.equal((await call("Lekarz", "/4", "PATCH", { nazwisko: "Zmieniony" })).status, 200);
    assert.equal(pacjenci[3].nazwisko, "Zmieniony");
    bladAudytu = true;
    assert.equal((await call("Lekarz", "/4", "PATCH", { nazwisko: "Nie zapisano" })).status, 500);
    assert.equal(pacjenci[3].nazwisko, "Zmieniony");
    assert.equal((await call("Lekarz", "/1")).status, 500);
    bladAudytu = false;
    zmienionyAutor = { rola: "Dyrektor" };
    assert.equal((await call("Lekarz", "/1")).status, 403);
    zmienionyAutor = null;
    assert.equal((await call("Lekarz", "/4", "DELETE")).status, 404);
    assert.ok(audyt.some(p => p[0] === "ODCZYT_PACJENTA"));
    assert.ok(audyt.some(p => p[0] === "EDYCJA_PACJENTA"));
    assert.ok(audyt.every(p => !p[1].includes("00000000001") && !p[1].includes(dane.pesel) && !p[1].includes("Zmieniony")));
});
