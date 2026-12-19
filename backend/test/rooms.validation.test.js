import test from "node:test";
import assert from "node:assert/strict";
import {
    walidujId, walidujFiltr, walidujNowa, walidujEdycje, walidujStatus,
} from "../src/modules/rooms/rooms.validation.js";

function sprawdz(fn, req, status) {
    let liczba = 0;
    fn(req, {}, err => {
        liczba++;
        assert.equal(err?.status, status);
    });
    assert.equal(liczba, 1);
}

test("ID sali i filtr oddzialu", () => {
    for (const id of ["1", "9223372036854775807"]) {
        sprawdz(walidujId, { params: { id } }, undefined);
        const req = { query: { oddzial_id: id } };
        sprawdz(walidujFiltr, req, undefined);
        assert.equal(req.filtrOddzialu, id);
    }
    const req = { query: {} };
    sprawdz(walidujFiltr, req, undefined);
    assert.equal(req.filtrOddzialu, null);
    for (const id of ["0", "-1", "01", "1.5", "9223372036854775808", "", "abc"]) {
        sprawdz(walidujId, { params: { id } }, 400);
        sprawdz(walidujFiltr, { query: { oddzial_id: id } }, 400);
    }
    for (const query of [{ oddzial_id: ["1", "2"] }, { oddzial_id: {} }, { limit: "1" }])
        sprawdz(walidujFiltr, { query }, 400);
});

test("Dodawanie sali", () => {
    const body = { numer: " 101 ", typ_sali: " Chorych ", oddzial_id: 1 };
    const req = { body };
    sprawdz(walidujNowa, req, undefined);
    assert.deepEqual(req.daneSali, { numer: "101", typ_sali: "Chorych", oddzial_id: "1" });
    for (const dane of [
        null, [], {}, { ...body, numer: "" }, { ...body, typ_sali: "A\0B" },
        { ...body, numer: 101 }, { ...body, oddzial_id: "0" },
        { ...body, oddzial_id: 9007199254740992 }, { ...body, oddzial_id: true },
        { ...body, numer: "A".repeat(101) }, { ...body, wylaczona_z_uzytku: true },
    ]) sprawdz(walidujNowa, { body: dane }, 400);
    sprawdz(walidujNowa, { body: { numer: "101", typ_sali: "Chorych" } }, 400);
});

test("Edycja sali tylko dozwolonych pol", () => {
    const req = { body: { numer: " R01 " } };
    sprawdz(walidujEdycje, req, undefined);
    assert.deepEqual(req.daneSali, { numer: "R01" });
    sprawdz(walidujEdycje, { body: { typ_sali: "Pooperacyjna" } }, undefined);
    for (const body of [{}, { oddzial_id: "2" }, { id: "1" }, { wylaczona_z_uzytku: false }, { typ_sali: " " }])
        sprawdz(walidujEdycje, { body }, 400);
});

test("Status sali", () => {
    for (const status of [true, false]) {
        const req = { body: { wylaczona_z_uzytku: status } };
        sprawdz(walidujStatus, req, undefined);
        assert.equal(req.daneSali.wylaczona_z_uzytku, status);
    }
    for (const body of [{}, { wylaczona_z_uzytku: "false" }, { wylaczona_z_uzytku: 0 },
        { wylaczona_z_uzytku: true, numer: "1" }])
        sprawdz(walidujStatus, { body }, 400);
});
