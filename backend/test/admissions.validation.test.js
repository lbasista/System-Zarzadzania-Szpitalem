import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujListe, walidujPrzyjecie, walidujStan, walidujTransfer, walidujAkceptacje } from "../src/modules/admissions/admissions.validation.js";

function sprawdz(fn, req) {
    let blad;
    fn(req, {}, err => { blad = err; });
    if (blad) throw blad;
    return req;
}

test("walidacja przyjecia pacjenta i trybu przyjecia", () => {
    const body = { pacjent_id: 1, lozko_id: "2", tryb_przyjecia: "CITO", stan_zdrowia: " Stabilny " };
    assert.deepEqual(sprawdz(walidujPrzyjecie, { body }).danePobytu,
        { ...body, pacjent_id: "1", stan_zdrowia: "Stabilny" });
    for (const dane of [{ ...body, lozko_id: 0 }, { ...body, tryb_przyjecia: "Inny" },
        { ...body, stan_zdrowia: "" }, { ...body, lekarz_id: 9 }, {}])
        assert.throws(() => sprawdz(walidujPrzyjecie, { body: dane }), { status: 400 });
});

test("walidacja karty pobytu i filtrowania", () => {
    assert.equal(sprawdz(walidujListe, { query: {} }).aktywne, true);
    assert.equal(sprawdz(walidujListe, { query: { aktywne: "false" } }).aktywne, false);
    assert.throws(() => sprawdz(walidujListe, { query: { oddzial_id: "1" } }), { status: 400 });
    assert.doesNotThrow(() => sprawdz(walidujId, { params: { id: "9223372036854775807" } }));
    assert.throws(() => sprawdz(walidujId, { params: { id: "9223372036854775808" } }), { status: 400 });
});

test("walidacja zmiany stanu, przeniesienia i akceptacji wypisu", () => {
    assert.equal(sprawdz(walidujStan, { body: { stan_zdrowia: "Dobry" } }).danePobytu, "Dobry");
    assert.equal(sprawdz(walidujTransfer, { body: { lozko_id: 4 } }).danePobytu, "4");
    assert.equal(sprawdz(walidujAkceptacje, { body: { zatwierdzony: false } }).danePobytu, false);
    assert.throws(() => sprawdz(walidujStan, { body: { stan_zdrowia: "A", data_wypisu: "B" } }), { status: 400 });
    assert.throws(() => sprawdz(walidujTransfer, { body: { lozko_id: -1 } }), { status: 400 });
    assert.throws(() => sprawdz(walidujAkceptacje, { body: { zatwierdzony: "true" } }), { status: 400 });
});
