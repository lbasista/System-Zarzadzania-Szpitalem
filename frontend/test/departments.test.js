import test from "node:test";
import assert from "node:assert/strict";
import {
    pobierzOddzialy, pobierzOddzial, dodajOddzial, edytujOddzial, zmienStatusPrzyjec,
} from "../src/api/departments.js";
import {
    mozeOdczytacOddzialy, mozeZarzadzacOddzialami, mozeZmienicStatusPrzyjec, wybierzOddzial,
} from "../src/utils/departments.js";

const oddzial = { id: "9223372036854775807", nazwa: "Chirurgia", przyjecia_wstrzymane: false };
const token = "token-testowy";

for (const [opis, wykonaj, sciezka, metoda, body, wynik, status] of [
    ["lista", () => pobierzOddzialy(token), "/api/departments", "GET", undefined, [oddzial], 200],
    ["szczegóły", () => pobierzOddzial(token, oddzial.id), `/api/departments/${oddzial.id}`, "GET", undefined, oddzial, 200],
    ["dodanie", () => dodajOddzial(token, "Chirurgia"), "/api/departments", "POST", { nazwa: "Chirurgia" }, oddzial, 201],
    ["edycja", () => edytujOddzial(token, oddzial.id, "Chirurgia"), `/api/departments/${oddzial.id}`, "PATCH", { nazwa: "Chirurgia" }, oddzial, 200],
    ["wstrzymanie", () => zmienStatusPrzyjec(token, oddzial.id, true), `/api/departments/${oddzial.id}/admissions`, "PATCH", { przyjecia_wstrzymane: true }, { ...oddzial, przyjecia_wstrzymane: true }, 200],
    ["wznowienie", () => zmienStatusPrzyjec(token, oddzial.id, false), `/api/departments/${oddzial.id}/admissions`, "PATCH", { przyjecia_wstrzymane: false }, oddzial, 200],
]) {
    test(`API oddziałów: ${opis}`, async t => {
        t.mock.method(globalThis, "fetch", async (url, opts) => {
            assert.equal(url, sciezka);
            assert.equal(opts.method, metoda);
            assert.equal(opts.headers.Authorization, `Bearer ${token}`);
            assert.equal(opts.cache, "no-store");
            if (body === undefined) assert.equal(opts.body, undefined);
            else {
                assert.equal(opts.headers["Content-Type"], "application/json");
                assert.deepEqual(JSON.parse(opts.body), body);
            }
            return Response.json(wynik, { status });
        });
        assert.deepEqual(await wykonaj(), wynik);
    });
}

for (const status of [400, 401, 403, 404, 500]) {
    test(`API oddziałów: błąd HTTP ${status}`, async t => {
        t.mock.method(globalThis, "fetch", async () =>
            Response.json({ blad: "Komunikat serwera" }, { status }));
        await assert.rejects(pobierzOddzialy(token), { status, message: "Komunikat serwera" });
    });
}

test("API oddziałów: błąd sieci", async t => {
    t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
    await assert.rejects(pobierzOddzialy(token), { status: 0 });
});

test("API oddziałów: anulowanie żądania", async t => {
    const controller = new AbortController();
    controller.abort();
    t.mock.method(globalThis, "fetch", async (url, opts) => {
        assert.equal(opts.signal.aborted, true);
        throw opts.signal.reason;
    });
    await assert.rejects(pobierzOddzialy(token, controller.signal), { status: 0 });
});

test("uprawnienia widoku oddziałów", () => {
    for (const rola of ["Dyrektor", "Lekarz", "Ordynator", "Pielegniarka", "Oddzialowa", "Sanitariusz"]) {
        const user = { rola, oddzial_id: "1" };
        assert.equal(mozeOdczytacOddzialy(user), true);
        assert.equal(mozeZarzadzacOddzialami(user), rola === "Dyrektor");
        assert.equal(mozeZmienicStatusPrzyjec(user, "1"), rola === "Ordynator");
        assert.equal(mozeZmienicStatusPrzyjec(user, "2"), false);
        assert.equal(mozeOdczytacOddzialy({ rola, oddzial_id: null }),
            ["Dyrektor", "Lekarz", "Ordynator"].includes(rola));
        assert.equal(mozeZmienicStatusPrzyjec({ rola, oddzial_id: null }, "1"), false);
    }
    const nieznany = { rola: "Nieznana", oddzial_id: "1" };
    assert.equal(mozeOdczytacOddzialy(nieznany), false);
    assert.equal(mozeZarzadzacOddzialami(nieznany), false);
    assert.equal(mozeZmienicStatusPrzyjec(nieznany, "1"), false);
});

test("wybór oddziału tylko z listy otrzymanej z API", () => {
    const lista = [{ id: "1" }, oddzial];
    assert.equal(wybierzOddzial(lista, oddzial.id, "1"), oddzial);
    assert.equal(wybierzOddzial(lista, "3", "1"), lista[0]);
    assert.equal(wybierzOddzial(lista, null, oddzial.id), oddzial);
    assert.equal(wybierzOddzial(lista, null, null), lista[0]);
    assert.equal(wybierzOddzial([], "1", "1"), null);
});
