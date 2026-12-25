import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujListe, walidujNowy, walidujEdycje } from "../src/modules/schedules/schedules.validation.js";

function sprawdz(fn, req) {
    let blad;
    fn(req, {}, err => { blad = err; });
    if (blad) throw blad;
    return req;
}

test("walidacja nowego dyzuru i zmiany przez polnoc", () => {
    const body = { pracownik_id: 1, data_od: "2099-12-01T22:00", data_do: "2099-12-02T06:00" };
    assert.deepEqual(sprawdz(walidujNowy, { body }).daneDyzuru,
        { pracownik_id: "1", data_od: "2099-12-01T22:00:00", data_do: "2099-12-02T06:00:00" });
    for (const dane of [{ ...body, data_od: "2099-02-30T10:00" }, { ...body, data_od: "2099-12-01T24:00" },
        { ...body, data_do: body.data_od }, { ...body, data_do: "2099-12-01T21:00" }, { ...body, pracownik_id: 0 }])
        assert.throws(() => sprawdz(walidujNowy, { body: dane }), { status: 400 });
});

test("walidacja edycji dyzuru", () => {
    const body = { data_od: "2099-12-01T07:00", data_do: "2099-12-01T15:00" };
    assert.equal(sprawdz(walidujEdycje, { body }).daneDyzuru.data_do, "2099-12-01T15:00:00");
    assert.throws(() => sprawdz(walidujEdycje, { body: { ...body, pracownik_id: "2" } }), { status: 400 });
});

test("walidacja identyfikatorow i filtrowania", () => {
    assert.deepEqual(sprawdz(walidujListe, { query: {} }).filtr, { pracownik_id: null, data_od: null, data_do: null });
    assert.equal(sprawdz(walidujListe, { query: { pracownik_id: "1" } }).filtr.pracownik_id, "1");
    assert.throws(() => sprawdz(walidujListe, { query: { oddzial_id: "2" } }), { status: 400 });
    assert.throws(() => sprawdz(walidujListe, { query: { data_od: "2099-12-02T07:00", data_do: "2099-12-01T07:00" } }), { status: 400 });
    assert.throws(() => sprawdz(walidujId, { params: { id: "9223372036854775808" } }), { status: 400 });
});
