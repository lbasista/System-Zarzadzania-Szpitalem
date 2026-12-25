import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujListe, walidujNowy, walidujEdycje, walidujDecyzje } from "../src/modules/medical-records/medical-records.validation.js";

function sprawdz(fn, req) {
    let blad;
    fn(req, {}, err => { blad = err; });
    if (blad) throw blad;
    return req;
}

test("walidacja wpisu dokumentacji medycznej", () => {
    const body = { karta_pobytu_id: 1, typ: "Wpis_lekarski", tresc: " Test " };
    assert.deepEqual(sprawdz(walidujNowy, { body }).daneWpisu, { karta_pobytu_id: "1", typ: body.typ, tresc: "Test" });
    for (const dane of [{ ...body, karta_pobytu_id: 0 }, { ...body, typ: "toString" }, { ...body, tresc: "" }, { ...body, status: "Zrealizowany" }])
        assert.throws(() => sprawdz(walidujNowy, { body: dane }), { status: 400 });
});

test("walidacja listy, edycji i decyzji", () => {
    assert.deepEqual(sprawdz(walidujListe, { query: { karta_pobytu_id: "1" } }).filtr, { karta_pobytu_id: "1", typ: null });
    assert.throws(() => sprawdz(walidujListe, { query: {} }), { status: 400 });
    assert.throws(() => sprawdz(walidujId, { params: { id: "9223372036854775808" } }), { status: 400 });
    assert.equal(sprawdz(walidujEdycje, { body: { tresc: "Korekta" } }).daneWpisu, "Korekta");
    assert.equal(sprawdz(walidujDecyzje, { body: { zatwierdzony: false } }).daneWpisu, false);
    assert.throws(() => sprawdz(walidujDecyzje, { body: { zatwierdzony: "true" } }), { status: 400 });
});
