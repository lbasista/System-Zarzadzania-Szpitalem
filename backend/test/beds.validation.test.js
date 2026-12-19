import test from "node:test";
import assert from "node:assert/strict";
import {
    walidujId, walidujFiltr, walidujNowe, walidujEdycje, walidujStatus, walidujDezynfekcje,
} from "../src/modules/beds/beds.validation.js";

function sprawdz(fn, req, status) {
    let liczba = 0;
    fn(req, {}, err => {
        liczba++;
        assert.equal(err?.status, status);
    });
    assert.equal(liczba, 1);
}

test("ID lozka i filtry", () => {
    for (const id of ["1", "9223372036854775807"])
        sprawdz(walidujId, { params: { id } }, undefined);
    for (const id of ["0", "-1", "01", "1.5", "9223372036854775808", "", "abc"])
        sprawdz(walidujId, { params: { id } }, 400);
    const req = { query: { oddzial_id: "1", sala_id: "2", status: "Do_Dezynfekcji", dostepne: "false", dezynfekcja_zakonczona: "true" } };
    sprawdz(walidujFiltr, req, undefined);
    assert.deepEqual(req.filtrLozek, {
        oddzial_id: "1", sala_id: "2", status: "Do_Dezynfekcji", dostepne: false, dezynfekcja_zakonczona: true,
    });
    sprawdz(walidujFiltr, { query: {} }, undefined);
    for (const query of [
        { sala_id: ["1", "2"] }, { oddzial_id: "0" }, { status: "ABC" },
        { dezynfekcja_zakonczona: "0" }, { dostepne: "1" }, { limit: "1" },
    ]) sprawdz(walidujFiltr, { query }, 400);
});

test("Dodawanie i edycja lozka", () => {
    const req = { body: { numer: " 01-A ", sala_id: 1 } };
    sprawdz(walidujNowe, req, undefined);
    assert.deepEqual(req.daneLozka, { numer: "01-A", sala_id: "1" });
    for (const body of [
        null, [], {}, { numer: "1" }, { numer: " ", sala_id: "1" },
        { numer: "A\0B", sala_id: "1" }, { numer: "1", sala_id: "0" },
        { numer: "1", sala_id: 9007199254740992 }, { numer: "1", sala_id: "1", status: "Wolne" },
    ]) sprawdz(walidujNowe, { body }, 400);
    const edycja = { body: { numer: " 2 " } };
    sprawdz(walidujEdycje, edycja, undefined);
    assert.deepEqual(edycja.daneLozka, { numer: "2" });
    for (const body of [{}, { numer: "a".repeat(101) }, { numer: "2", sala_id: "3" }, { status: "Wolne" }])
        sprawdz(walidujEdycje, { body }, 400);
});

test("Status lozka i zakonczenie dezynfekcji", () => {
    for (const status of ["Wolne", "Do_Dezynfekcji", "Wylaczone"])
        sprawdz(walidujStatus, { body: { status } }, undefined);
    for (const body of [{}, { status: "Zajete" }, { status: 0 }, { status: "Wolne", dezynfekcja_zakonczona: true }])
        sprawdz(walidujStatus, { body }, 400);
    sprawdz(walidujDezynfekcje, { body: { dezynfekcja_zakonczona: true } }, undefined);
    for (const body of [{}, { dezynfekcja_zakonczona: false }, { dezynfekcja_zakonczona: "true" }, { dezynfekcja_zakonczona: true, status: "Wolne" }])
        sprawdz(walidujDezynfekcje, { body }, 400);
});
