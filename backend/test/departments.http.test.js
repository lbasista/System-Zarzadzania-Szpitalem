import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/config/database.js";
import { generujToken } from "../src/utils/jwt.js";

test("HTTP: oddzialy i uprawnienia", async t => {
    process.env.JWT_SECRET = "test-only-secret";
    const role = ["Dyrektor", "Ordynator", "Lekarz", "Oddzialowa", "Pielegniarka", "Sanitariusz"];
    const oddzialy = [{ id: "1", nazwa: "A", przyjecia_wstrzymane: false }, { id: "2", nazwa: "B", przyjecia_wstrzymane: false }];
    const oryginal = pool.query;
    pool.query = async (sql, p) => {
        if (sql.includes("UPDATE sesja s")) {
            const rola = role[Number(p[1]) - 1];
            return { rows: rola ? [{ id: p[1], rola, oddzial_id: "1" }] : [] };
        }
        if (sql.includes("INSERT INTO oddzial")) {
            const o = { id: "3", nazwa: p[0], przyjecia_wstrzymane: false };
            oddzialy.push(o);
            return { rows: [o] };
        }
        if (sql.includes("UPDATE oddzial")) {
            const o = oddzialy.find(x => x.id === p[0]);
            if (o) {
                if (sql.includes("SET nazwa")) o.nazwa = p[1];
                else o.przyjecia_wstrzymane = p[1];
            }
            return { rows: o ? [o] : [] };
        }
        if (sql.includes("FROM oddzial"))
            return { rows: oddzialy.filter(x => p[0] === null || x.id === p[0]) };
        throw new Error("Nieoczekiwane zapytanie");
    };
    const server = app.listen(0, "127.0.0.1");
    t.after(async () => {
        pool.query = oryginal;
        await new Promise(resolve => server.close(resolve));
        await pool.end();
    });
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    const base = `http://127.0.0.1:${server.address().port}/api/departments`;
    const call = (rola, path = "", method = "GET", body) => {
        const headers = { "Content-Type": "application/json" };
        if (rola) headers.Authorization = "Bearer " + generujToken(
            { id: String(role.indexOf(rola) + 1), rola }, "12345678-1234-1234-1234-123456789abc",
        );
        return fetch(base + path, { method, headers, body: JSON.stringify(body) });
    };
    assert.equal((await call(null)).status, 401);
    for (const rola of role) {
        const r = await call(rola);
        assert.equal(r.status, 200);
        assert.equal((await r.json()).length, role.indexOf(rola) < 3 ? 2 : 1);
        assert.equal((await call(rola, "/2")).status, role.indexOf(rola) < 3 ? 200 : 403);
        if (rola !== "Dyrektor")
            assert.equal((await call(rola, "", "POST", { nazwa: "C" })).status, 403);
        if (rola !== "Ordynator")
            assert.equal((await call(rola, "/1/admissions", "PATCH", { przyjecia_wstrzymane: true })).status, 403);
    }
    assert.equal((await call("Dyrektor", "", "POST", { nazwa: "C" })).status, 201);
    assert.equal((await call("Dyrektor", "/3", "PATCH", { nazwa: "D" })).status, 200);
    assert.equal((await call("Dyrektor", "/3", "PATCH", { przyjecia_wstrzymane: true })).status, 400);
    assert.equal((await call("Dyrektor", "/99")).status, 404);
    assert.equal((await call("Dyrektor", "/0")).status, 400);
    assert.equal((await call("Ordynator", "/2/admissions", "PATCH", { przyjecia_wstrzymane: true })).status, 403);
    const r = await call("Ordynator", "/1/admissions", "PATCH", { przyjecia_wstrzymane: true });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).przyjecia_wstrzymane, true);
    assert.equal((await call("Ordynator", "/1/admissions", "PATCH", { przyjecia_wstrzymane: false })).status, 200);
});
