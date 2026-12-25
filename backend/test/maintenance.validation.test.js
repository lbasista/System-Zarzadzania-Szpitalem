import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujListe, walidujNowe, walidujStatus } from "../src/modules/maintenance/maintenance.validation.js";

function sprawdz(fn, req) {
    let blad;
    fn(req, {}, err => { blad = err; });
    if (blad) throw blad;
    return req;
}

test("walidacja zgloszenia awarii", () => {
    const body = { opis: " Uszkodzony przycisk ", lokalizacja: " Sala 101 " };
    assert.deepEqual(sprawdz(walidujNowe, { body }).daneZgloszenia, { opis: "Uszkodzony przycisk", lokalizacja: "Sala 101" });
    for (const dane of [{ ...body, opis: "" }, { ...body, lokalizacja: null }, { ...body, pracownik_id: 1 },
        { ...body, status: "Zakonczona" }, { ...body, opis: "a".repeat(2001) }, { ...body, lokalizacja: "\0" }])
        assert.throws(() => sprawdz(walidujNowe, { body: dane }), { status: 400 });
});

test("walidacja filtrow i statusu awarii", () => {
    assert.equal(sprawdz(walidujListe, { query: {} }).filtr, null);
    assert.equal(sprawdz(walidujListe, { query: { status: "W realizacji" } }).filtr, "W realizacji");
    assert.throws(() => sprawdz(walidujListe, { query: { status: ["Zgloszona"] } }), { status: 400 });
    assert.throws(() => sprawdz(walidujId, { params: { id: "9223372036854775808" } }), { status: 400 });
    assert.equal(sprawdz(walidujStatus, { body: { status: "Zakonczona" } }).daneZgloszenia, "Zakonczona");
    assert.throws(() => sprawdz(walidujStatus, { body: { status: "Inny" } }), { status: 400 });
});
