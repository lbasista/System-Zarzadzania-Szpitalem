import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujZamowienie } from "../src/modules/blood-bank/blood-bank.validation.js";

function sprawdz(fn, req) {
    fn(req, {}, err => { if (err) throw err; });
    return req;
}

test("walidacja grupy krwi i ilosci zamowienia", () => {
    const dane = { grupa_krwi: "AB-", ilosc: 2 };
    assert.deepEqual(sprawdz(walidujZamowienie, { body: dane }).daneZamowienia, dane);
    for (const grupa_krwi of ["0+", "0-", "A+", "A-", "B+", "B-", "AB+", "AB-"])
        assert.doesNotThrow(() => sprawdz(walidujZamowienie, { body: { grupa_krwi, ilosc: 1 } }));
    for (const body of [null, [], {}, { ...dane, grupa_krwi: "X" }, { ...dane, grupa_krwi: ["A+"] },
        { ...dane, ilosc: 0 }, { ...dane, ilosc: -1 }, { ...dane, ilosc: 1.5 },
        { ...dane, ilosc: "2" }, { ...dane, ilosc: 2147483648 }, { ...dane, oddzial_id: 2 }])
        assert.throws(() => sprawdz(walidujZamowienie, { body }), { status: 400 });
});

test("id zamowienia krwi musi miescic sie w bigint", () => {
    assert.doesNotThrow(() => sprawdz(walidujId, { params: { id: "9223372036854775807" } }));
    for (const id of ["0", "-1", "abc", "1.5", "9223372036854775808"])
        assert.throws(() => sprawdz(walidujId, { params: { id } }), { status: 400 });
});
