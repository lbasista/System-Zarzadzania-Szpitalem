import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujListe, walidujZlecenie, walidujEdycje, walidujDecyzje } from "../src/modules/surgeries/surgeries.validation.js";

function sprawdz(fn, req) {
    let blad;
    fn(req, {}, err => { blad = err; });
    if (blad) throw blad;
    return req;
}

test("walidacja zlecenia zabiegu i terminu", () => {
    const body = { karta_pobytu_id: 1, nazwa_procedury: " Zabieg testowy ", termin: "2099-12-01T10:00", wymaga_sali_r: true };
    assert.deepEqual(sprawdz(walidujZlecenie, { body }).daneZabiegu,
        { ...body, karta_pobytu_id: "1", nazwa_procedury: "Zabieg testowy", termin: "2099-12-01T10:00:00" });
    for (const dane of [{ ...body, termin: "2099-02-30T10:00" }, { ...body, termin: "2099-12-01T24:00" },
        { ...body, termin: "2099-12-01T10:00Z" }, { ...body, wymaga_sali_r: "true" },
        { ...body, nazwa_procedury: "" }, { ...body, ordynator_id: 1 }])
        assert.throws(() => sprawdz(walidujZlecenie, { body: dane }), { status: 400 });
});

test("walidacja edycji i decyzji sali R", () => {
    const body = { nazwa_procedury: "Zabieg", termin: "2099-12-01T11:00", wymaga_sali_r: false };
    assert.equal(sprawdz(walidujEdycje, { body }).daneZabiegu.wymaga_sali_r, false);
    assert.throws(() => sprawdz(walidujEdycje, { body: { ...body, karta_pobytu_id: "2" } }), { status: 400 });
    assert.equal(sprawdz(walidujDecyzje, { body: { zaakceptowana: false } }).daneZabiegu, false);
    assert.throws(() => sprawdz(walidujDecyzje, { body: { zaakceptowana: "false" } }), { status: 400 });
});

test("walidacja ID i filtrow zabiegow", () => {
    assert.deepEqual(sprawdz(walidujListe, { query: {} }).filtr, { karta_pobytu_id: null, oczekujace: false });
    assert.deepEqual(sprawdz(walidujListe, { query: { karta_pobytu_id: "1", oczekujace: "true" } }).filtr,
        { karta_pobytu_id: "1", oczekujace: true });
    assert.throws(() => sprawdz(walidujListe, { query: { oddzial_id: "1" } }), { status: 400 });
    assert.throws(() => sprawdz(walidujId, { params: { id: "9223372036854775808" } }), { status: 400 });
});
