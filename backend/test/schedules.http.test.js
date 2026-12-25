import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: grafik dyzurow, kolizje i uprawnienia", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Lekarz", "Ordynator", "Pielegniarka", "Oddzialowa", "Sanitariusz"];
    const pracownicy = role.map((rola, i) => ({ id: String(i + 1), rola, oddzial_id: "1", aktywny: true }));
    pracownicy.push({ id: "7", rola: "Lekarz", oddzial_id: "2", aktywny: true });
    const dyzury = [], audyt = [];
    let nastepneId = 1;
    const query = async (sql, p = []) => {
        if (sql.includes("UPDATE sesja s")) return { rows: pracownicy.filter(x => x.id === p[1]) };
        if (sql.includes("FROM pracownik WHERE")) return { rows: pracownicy.filter(x => x.id === p[0]) };
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql) || sql.startsWith("LOCK TABLE grafik_dyzurow")) return { rows: [] };
        if (sql.startsWith("INSERT INTO log_audytowy")) {
            audyt.push(p);
            return { rows: [] };
        }
        if (sql.startsWith("SELECT g.id")) {
            const rows = dyzury.filter(g => {
                const pracownik = pracownicy.find(x => x.id === g.pracownik_id);
                if (g.pracownik_id !== p[0] && (pracownik.oddzial_id !== p[1] || !p[2].includes(pracownik.rola))) return false;
                return sql.includes("AND g.id = $4") ? g.id === p[3] :
                    (p[3] === null || g.pracownik_id === p[3]) &&
                    (p[4] === null || g.data_do > p[4]) && (p[5] === null || g.data_od < p[5]);
            });
            return { rows: structuredClone(rows) };
        }
        if (sql.startsWith("SELECT EXISTS")) return { rows: [{ kolizja: dyzury.some(g =>
            g.pracownik_id === p[0] && g.data_od < p[2] && g.data_do > p[1] && g.id !== p[3]) }] };
        if (sql.startsWith("INSERT INTO grafik_dyzurow")) {
            const dyzur = { id: String(nastepneId++), data_od: p[0], data_do: p[1], pracownik_id: p[2] };
            dyzury.push(dyzur);
            return { rows: [dyzur] };
        }
        if (sql.startsWith("UPDATE grafik_dyzurow")) {
            const dyzur = dyzury.find(g => g.id === p[0]);
            Object.assign(dyzur, { data_od: p[1], data_do: p[2] });
            return { rows: [dyzur] };
        }
        if (sql.startsWith("DELETE FROM grafik_dyzurow")) {
            dyzury.splice(dyzury.findIndex(g => g.id === p[0]), 1);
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
    const base = `http://127.0.0.1:${server.address().port}/api/schedules`;
    const call = (rola, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (rola) headers.Authorization = "Bearer " + generujToken(
            { id: String(role.indexOf(rola) + 1), rola }, "12345678-1234-1234-1234-123456789abc",
        );
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    const dane = { pracownik_id: "2", data_od: "2099-12-01T07:00", data_do: "2099-12-01T15:00" };
    assert.equal((await call(null)).status, 401);
    for (const rola of role) assert.equal((await call(rola)).status, 200);
    assert.equal((await call("Lekarz", "", "POST", dane)).status, 403);
    assert.equal((await call("Oddzialowa", "", "POST", dane)).status, 404);
    assert.equal((await call("Ordynator", "", "POST", { ...dane, pracownik_id: "7" })).status, 404);
    assert.equal((await call("Ordynator", "", "POST", dane)).status, 201);
    assert.equal((await call("Ordynator", "", "POST", dane)).status, 409);
    assert.equal((await call("Ordynator", "", "POST", { ...dane, data_od: "2099-12-01T15:00", data_do: "2099-12-01T23:00" })).status, 201);
    assert.equal((await call("Oddzialowa", "", "POST", { ...dane, pracownik_id: "4" })).status, 201);
    assert.equal((await (await call("Lekarz")).json()).length, 2);
    assert.equal((await (await call("Ordynator")).json()).length, 2);
    assert.equal((await (await call("Pielegniarka")).json()).length, 1);
    assert.equal((await (await call("Sanitariusz")).json()).length, 0);
    assert.equal((await call("Pielegniarka", "/1")).status, 404);
    assert.equal((await call("Lekarz", "/1", "DELETE")).status, 403);
    assert.equal((await call("Ordynator", "/1", "PATCH", { data_od: "2099-12-01T14:00", data_do: "2099-12-01T16:00" })).status, 409);
    assert.equal((await call("Ordynator", "/1", "PATCH", { data_od: "2099-12-01T06:00", data_do: "2099-12-01T14:00" })).status, 200);
    assert.equal((await call("Ordynator", "/1", "DELETE")).status, 204);
    assert.equal((await call("Lekarz", "/1")).status, 404);
    assert.ok(audyt.some(p => p[0] === "ANULOWANIE_DYZURU"));
});
