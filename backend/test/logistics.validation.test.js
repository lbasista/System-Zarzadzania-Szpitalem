import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujListe, walidujNowe, walidujStatus } from "../src/modules/logistics/logistics.validation.js";

function sprawdz(fn, req) {
    let blad;
    fn(req, {}, err => { blad = err; });
    if (blad) throw blad;
    return req;
}

test("walidacja zlecenia logistycznego", () => {
    const body = { karta_pobytu_id: 1, sanitariusz_id: 2, typ: "Transport pacjenta", priorytet_cito: false };
    assert.deepEqual(sprawdz(walidujNowe, { body }).daneZlecenia,
        { ...body, karta_pobytu_id: "1", sanitariusz_id: "2", zlecenie_badania_id: null });
    for (const dane of [{ ...body, karta_pobytu_id: 0 }, { ...body, typ: "Inne" },
        { ...body, priorytet_cito: "true" }, { ...body, status: "Zrealizowany" },
        { ...body, typ: "Transport materialu" }, { ...body, typ: "Mycie pacjenta", zlecenie_badania_id: 1 }])
        assert.throws(() => sprawdz(walidujNowe, { body: dane }), { status: 400 });
    assert.equal(sprawdz(walidujNowe, { body: { ...body, typ: "Transport materialu", zlecenie_badania_id: 1 } }).daneZlecenia.zlecenie_badania_id, "1");
});

test("walidacja filtrow i statusu zlecenia", () => {
    assert.deepEqual(sprawdz(walidujListe, { query: { status: "W_Drodze" } }).filtr, { status: "W_Drodze", karta_pobytu_id: null });
    assert.throws(() => sprawdz(walidujListe, { query: { status: "Nieznany" } }), { status: 400 });
    assert.throws(() => sprawdz(walidujId, { params: { id: "9223372036854775808" } }), { status: 400 });
    assert.equal(sprawdz(walidujStatus, { body: { status: "Zrealizowany" } }).daneZlecenia, "Zrealizowany");
    assert.throws(() => sprawdz(walidujStatus, { body: { status: "Inny" } }), { status: 400 });
});
