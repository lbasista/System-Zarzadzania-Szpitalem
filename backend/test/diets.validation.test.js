import test from "node:test";
import assert from "node:assert/strict";
import { walidujRaport } from "../src/modules/diets/diets.validation.js";
import { raportCsv } from "../src/modules/diets/diets.service.js";

test("raport dotyczy aktualnego dnia", () => {
    let blad;
    walidujRaport({ query: {} }, {}, err => { blad = err; });
    assert.equal(blad, undefined);
    walidujRaport({ query: { data: "2020-01-01" } }, {}, err => { blad = err; });
    assert.equal(blad.status, 400);
});

test("CSV diet obsluguje brak diety, pusty oddzial, cudzyslowy i formuly", () => {
    const dane = { data: "2026-12-25", oddzial: 'Oddzial "A"', diety: [
        { dieta: null, liczba_pacjentow: 2 },
        { dieta: "Podstawowa;test", liczba_pacjentow: 1 },
        { dieta: "=1+1", liczba_pacjentow: 3 },
    ] };
    const csv = raportCsv(dane);
    assert.ok(csv.startsWith("\uFEFFData;Oddzial;Dieta;Liczba pacjentow\r\n"));
    assert.ok(csv.includes('"Oddzial ""A""";"Brak przypisanej diety";"2"'));
    assert.ok(csv.includes('"Podstawowa;test";"1"'));
    assert.ok(csv.includes(`"'=1+1";"3"`));
    assert.ok(raportCsv({ ...dane, diety: [] }).includes('"Brak aktywnych pacjentow";"0"'));
});
