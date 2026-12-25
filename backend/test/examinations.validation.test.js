import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujListe, walidujZlecenie, walidujWynik } from "../src/modules/examinations/examinations.validation.js";

function sprawdz(fn, req) {
    let blad;
    fn(req, {}, err => { blad = err; });
    if (blad) throw blad;
    return req;
}

test("walidacja zlecenia badania", () => {
    const body = { karta_pobytu_id: 1, typ_badania: " Morfologia " };
    assert.deepEqual(sprawdz(walidujZlecenie, { body }).daneBadania,
        { karta_pobytu_id: "1", typ_badania: "Morfologia" });
    for (const dane of [{ ...body, karta_pobytu_id: 0 }, { ...body, typ_badania: "" },
        { ...body, lekarz_id: 9 }, {}])
        assert.throws(() => sprawdz(walidujZlecenie, { body: dane }), { status: 400 });
});

test("walidacja wyniku badania", () => {
    assert.deepEqual(sprawdz(walidujWynik, { body: { wynik: " Wynik testowy ", czy_krytyczny: true } }).daneBadania,
        { wynik: "Wynik testowy", czy_krytyczny: true });
    for (const body of [{ wynik: "", czy_krytyczny: true }, { wynik: "Wynik", czy_krytyczny: "true" },
        { wynik: "Wynik", czy_krytyczny: false, material_pobrany: true }])
        assert.throws(() => sprawdz(walidujWynik, { body }), { status: 400 });
});

test("walidacja identyfikatora oraz filtrow badań", () => {
    assert.deepEqual(sprawdz(walidujListe, { query: {} }).filtr,
        { karta_pobytu_id: null, czy_krytyczny: null });
    assert.deepEqual(sprawdz(walidujListe, { query: { karta_pobytu_id: "1", czy_krytyczny: "true" } }).filtr,
        { karta_pobytu_id: "1", czy_krytyczny: true });
    assert.throws(() => sprawdz(walidujListe, { query: { oddzial_id: "1" } }), { status: 400 });
    assert.throws(() => sprawdz(walidujListe, { query: { czy_krytyczny: "1" } }), { status: 400 });
    assert.throws(() => sprawdz(walidujId, { params: { id: "9223372036854775808" } }), { status: 400 });
});
