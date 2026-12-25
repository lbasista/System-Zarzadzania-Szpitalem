import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujIlosc } from "../src/modules/pharmacy/pharmacy.validation.js";

function sprawdz(fn, req) {
    fn(req, {}, err => { if (err) throw err; });
    return req;
}

test("ilosc leku musi byc dodatnia liczba calkowita", () => {
    assert.equal(sprawdz(walidujIlosc, { body: { ilosc: 5 } }).ilosc, 5);
    for (const body of [null, [], {}, { ilosc: 0 }, { ilosc: -1 }, { ilosc: 1.5 },
        { ilosc: "5" }, { ilosc: 2147483648 }, { ilosc: 1, oddzial_id: 2 }])
        assert.throws(() => sprawdz(walidujIlosc, { body }), { status: 400 });
});

test("id leku i zamowienia musi miescic sie w bigint", () => {
    assert.doesNotThrow(() => sprawdz(walidujId, { params: { id: "9223372036854775807" } }));
    for (const id of ["0", "-1", "abc", "1.5", "9223372036854775808"])
        assert.throws(() => sprawdz(walidujId, { params: { id } }), { status: 400 });
});
