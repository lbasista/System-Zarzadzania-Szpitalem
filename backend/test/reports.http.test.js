import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: statystyki, oblozenie, koszty, PDF i zakres rol", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Lekarz", "Ordynator", "Pielegniarka", "Oddzialowa", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: i === 2 ? "2" : "1", aktywny: true }));
    const oddzialy = ["1", "2"].map(oddzial_id => ({ oddzial_id, nazwa: "Oddział " + oddzial_id,
        lozka_razem: 2, lozka_czynne: 2, lozka_zajete: 1, lozka_dostepne: 1, lozka_do_dezynfekcji: 0,
        oblozenie_procent: 50, przyjecia_wstrzymane: false, pobyty: 1, aktywne_pobyty: 1, zakonczone_pobyty: 0,
        odrzucone_proby: 0, pacjenci_z_odmowa: 0, badania: 0, badania_z_wynikiem: 0, zabiegi: 0, koszt_pln: "0.00", liczba_kosztow: 0 }));
    const audyt = [], transakcje = [];
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1] && x.aktywny) };
        if (sql.includes("FROM pracownik WHERE")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) {
            transakcje.push(sql);
            return { rows: [] };
        }
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("SELECT id FROM pacjent WHERE")) return { rows: [{ id: p[0] }] };
        if (sql.includes("FROM karta_pobytu WHERE pacjent_id")) return { rows: [{ aktywny: false }] };
        if (sql.startsWith("SELECT l.id, l.sala_id, s.oddzial_id"))
            return { rows: [{ id: "1", sala_id: "1", oddzial_id: "1" }] };
        if (sql.startsWith("SELECT id FROM oddzial WHERE") || sql.startsWith("SELECT id FROM sala WHERE") ||
            sql.startsWith("SELECT id FROM lozko WHERE")) return { rows: [{ id: "1" }] };
        if (sql.startsWith("SELECT l.id, l.status, s.oddzial_id"))
            return { rows: [{ id: "1", status: "Zajete", oddzial_id: "1" }] };
        if (sql.startsWith("WITH lozka AS")) return { rows: oddzialy.filter(o => p[0] === null || o.oddzial_id === p[0]) };
        if (sql.startsWith("INSERT INTO koszt_oddzialu")) {
            const o = oddzialy.find(o => o.oddzial_id === p[0]);
            if (!o) return { rows: [] };
            o.koszt_pln = p[1]; o.liczba_kosztow++;
            return { rows: [{ id: "1", oddzial_id: p[0], kwota: p[1], opis: p[2], pracownik_id: p[3] }] };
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
    const base = `http://127.0.0.1:${server.address().port}/api/reports`;
    const call = (id, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (id) headers.Authorization = "Bearer " + generujToken(pracownicy[id - 1], "12345678-1234-1234-1234-123456789abc");
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    assert.equal((await call(null)).status, 401);
    for (const id of [2, 3, 4, 5, 6]) assert.equal((await call(id)).status, 403);
    assert.equal((await call(3, "/pdf")).status, 403);
    assert.equal((await call(2, "/occupancy")).status, 403);
    assert.equal((await (await call(3, "/occupancy")).json())[0].oddzial_id, "2");
    assert.equal((await (await call(1, "/occupancy")).json()).length, 2);
    const koszt = { oddzial_id: "1", kwota: "125.50", opis: "Materialy" };
    assert.equal((await call(3, "/costs", "POST", koszt)).status, 403);
    assert.equal((await call(1, "/costs", "POST", { ...koszt, kwota: "-3" })).status, 400);
    assert.equal((await call(1, "/costs", "POST", { ...koszt, oddzial_id: "999" })).status, 404);
    assert.equal((await call(1, "/costs", "POST", koszt)).status, 201);
    const raport = await (await call(1)).json();
    assert.equal(raport.oddzialy[0].koszt_pln, "125.50");
    assert.equal(raport.podsumowanie.koszt_pln, "125.50");
    assert.equal(raport.podsumowanie.oblozenie_procent, 50);
    const pdf = await call(1, "/pdf");
    assert.equal(pdf.status, 200);
    assert.match(pdf.headers.get("content-type"), /application\/pdf/);
    assert.match(pdf.headers.get("content-disposition"), /raport-zszs-/);
    assert.ok(Buffer.from(await pdf.arrayBuffer()).toString("utf8").startsWith("%PDF-1.4"));
    const odmowa = await fetch(base.replace("/reports", "/admissions"), {
        method: "POST",
        headers: { "Content-Type": "application/json",
            Authorization: "Bearer " + generujToken(pracownicy[1], "12345678-1234-1234-1234-123456789abc") },
        body: JSON.stringify({ pacjent_id: "7", lozko_id: "1", tryb_przyjecia: "SOR", stan_zdrowia: "Test" }),
    });
    assert.equal(odmowa.status, 409);
    assert.equal(transakcje.at(-1), "COMMIT");
    assert.ok(audyt.some(p => p[0] === "ODRZUCENIE_PRZYJECIA"));
    assert.ok(audyt.some(p => p[0] === "DODANIE_KOSZTU"));
    assert.ok(audyt.some(p => p[0] === "RAPORT"));
});
