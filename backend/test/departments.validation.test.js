import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujNazwe, walidujStatus } from "../src/modules/departments/departments.validation.js";

function sprawdz(fn, req, status) {
    let liczba = 0;
    fn(req, {}, err => {
        liczba++;
        assert.equal(err?.status, status);
    });
    assert.equal(liczba, 1);
}

test("ID oddzialu", () => {
    for (const id of ["1", "9223372036854775807"])
        sprawdz(walidujId, { params: { id } }, undefined);
    for (const id of ["0", "-1", "1.5", "01", "9223372036854775808", "abc"])
        sprawdz(walidujId, { params: { id } }, 400);
});

test("Nazwa oddzialu", () => {
    const req = { body: { nazwa: " Chirurgia " } };
    sprawdz(walidujNazwe, req, undefined);
    assert.equal(req.daneOddzialu.nazwa, "Chirurgia");
    for (const body of [null, [], {}, { nazwa: " " }, { nazwa: 1 }, { nazwa: "A", przyjecia_wstrzymane: true }])
        sprawdz(walidujNazwe, { body }, 400);
});

test("Status przyjec", () => {
    for (const status of [true, false])
        sprawdz(walidujStatus, { body: { przyjecia_wstrzymane: status } }, undefined);
    for (const body of [{}, { przyjecia_wstrzymane: "false" }, { przyjecia_wstrzymane: 0 }, { przyjecia_wstrzymane: true, nazwa: "A" }])
        sprawdz(walidujStatus, { body }, 400);
});
