import test from "node:test";
import assert from "node:assert/strict";
import { walidujNowego, walidujEdycje, walidujStatus, walidujHaslo, poprawneId, sprawdzPWZ } from "../src/modules/employees/employees.validation.js";

const dane = {
    imie: "Jan", nazwisko: "Demo", email: "jan@zszs.pl", login: "jan",
    rola: "Lekarz", nr_pwz: "1234567", oddzial_id: "1", haslo: "haslo123",
};

function sprawdz(fn, body, status = undefined) {
    const req = { body };
    let wywolania = 0;
    fn(req, {}, err => {
        wywolania++;
        assert.equal(err?.status, status);
    });
    assert.equal(wywolania, 1);
    return req.danePracownika;
}

test("nowy pracownik", () => assert.deepEqual(sprawdz(walidujNowego, dane), dane));
test("normalizacja", () => {
    assert.equal(sprawdz(walidujNowego, { ...dane, imie: " Jan ", oddzial_id: 2 }).oddzial_id, "2");
    assert.equal(sprawdz(walidujNowego, { ...dane, imie: " Jan " }).imie, "Jan");
});
for (const [pole, wartosc] of [
    ["email", "jan"], ["login", "jan@zszs.pl"], ["login", "jan demo"],
    ["rola", "Admin"], ["nr_pwz", null], ["oddzial_id", "0"],
    ["oddzial_id", "9223372036854775808"], ["haslo", "a"],
    ["haslo", "ą".repeat(37)], ["imie", ""], ["aktywny", false],
    ["haslo_hash", "hash"],
]) {
    test("odrzucenie: " + pole + " " + String(wartosc), () => sprawdz(walidujNowego, { ...dane, [pole]: wartosc }, 400));
}
test("edycja czesciowa", () => assert.deepEqual(sprawdz(walidujEdycje, { nazwisko: "Nowak" }), { nazwisko: "Nowak" }));
test("edycja bez hasla i statusu", () => {
    sprawdz(walidujEdycje, { haslo: "haslo123" }, 400);
    sprawdz(walidujEdycje, { aktywny: false }, 400);
    sprawdz(walidujEdycje, {}, 400);
});
test("status", () => {
    assert.deepEqual(sprawdz(walidujStatus, { aktywny: false }), { aktywny: false });
    sprawdz(walidujStatus, { aktywny: "false" }, 400);
});
test("reset hasla", () => {
    assert.equal(sprawdz(walidujHaslo, { haslo: "haslo123" }).haslo, "haslo123");
    sprawdz(walidujHaslo, { haslo: "123" }, 400);
});
test("ID bigint", () => {
    assert.equal(poprawneId("9223372036854775807"), true);
    for (const id of ["0", "-1", "01", "1.5", "9223372036854775808", 1])
        assert.equal(poprawneId(id), false);
});
test("PWZ po zmianie roli", () => {
    assert.throws(() => sprawdzPWZ({ rola: "Ordynator", nr_pwz: null }), { status: 400 });
    assert.doesNotThrow(() => sprawdzPWZ({ rola: "Sanitariusz", nr_pwz: null }));
});
