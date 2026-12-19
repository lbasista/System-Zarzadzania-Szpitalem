import test from "node:test";
import assert from "node:assert/strict";
import {
    poprawnyPesel, walidujId, walidujListe, walidujNowego, walidujEdycje, walidujWyszukiwanie,
} from "../src/modules/patients/patients.validation.js";

function pesel(prefiks) {
    const wagi = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
    return prefiks + (10 - wagi.reduce((s, w, i) => s + w * Number(prefiks[i]), 0) % 10) % 10;
}

function sprawdz(fn, req, status) {
    let liczba = 0;
    fn(req, {}, err => {
        liczba++;
        assert.equal(err?.status, status);
    });
    assert.equal(liczba, 1);
}

test("PESEL: format, data i cyfra kontrolna", () => {
    for (const prefiks of ["9001010000", "0022290000", "9882010000"])
        assert.equal(poprawnyPesel(pesel(prefiks)), true);
    for (const prefiks of ["0002290000", "9004310000", "9000000000", "0041010000"])
        assert.equal(poprawnyPesel(pesel(prefiks)), false);
    const poprawny = pesel("9001010000");
    assert.equal(poprawnyPesel(poprawny.slice(0, 10) + ((Number(poprawny[10]) + 1) % 10)), false);
    for (const v of ["00000000001", "", 123, null]) assert.equal(poprawnyPesel(v), false);
});

test("Dodawanie i edycja pacjenta", () => {
    const dane = { pesel: pesel("9001010000"), imie: " Jan ", nazwisko: " Testowy " };
    const req = { body: dane };
    sprawdz(walidujNowego, req, undefined);
    assert.deepEqual(req.danePacjenta, { ...dane, imie: "Jan", nazwisko: "Testowy" });
    for (const body of [null, [], {}, { ...dane, pesel: "00000000001" },
        { ...dane, imie: "" }, { ...dane, nazwisko: "A\0B" }, { ...dane, oddzial_id: "1" }])
        sprawdz(walidujNowego, { body }, 400);
    sprawdz(walidujEdycje, { body: { dieta: null } }, undefined);
    for (const body of [{}, { id: "1" }, { dieta: "" }, { pesel: "123" }])
        sprawdz(walidujEdycje, { body }, 400);
});

test("Id, stronicowanie i wyszukiwanie pacjentow", () => {
    for (const id of ["1", "9223372036854775807"]) sprawdz(walidujId, { params: { id } }, undefined);
    for (const id of ["0", "01", "-1", "9223372036854775808", "abc"]) sprawdz(walidujId, { params: { id } }, 400);
    const req = { query: { limit: "10", offset: "5" } };
    sprawdz(walidujListe, req, undefined);
    assert.deepEqual(req.strona, { limit: 10, offset: 5 });
    for (const query of [{ limit: "51" }, { offset: "-1" }, { limit: ["1", "2"] }, { pesel: "00000000001" }])
        sprawdz(walidujListe, { query }, 400);
    sprawdz(walidujWyszukiwanie, { body: { pesel: "00000000001" } }, undefined);
    const szukaj = { body: { nazwisko: " Testowy ", limit: 5 } };
    sprawdz(walidujWyszukiwanie, szukaj, undefined);
    assert.deepEqual(szukaj.danePacjenta, { nazwisko: "Testowy", pesel: null, limit: 5, offset: 0 });
    for (const body of [{}, { pesel: "123" }, { nazwisko: "" }, { pesel: "00000000001", nazwisko: "Testowy" }])
        sprawdz(walidujWyszukiwanie, { body }, 400);
});
