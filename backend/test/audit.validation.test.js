import test from "node:test";
import assert from "node:assert/strict";
import { walidujId, walidujListe } from "../src/modules/audit/audit.validation.js";

function sprawdz(fn, req) {
    let blad;
    fn(req, {}, err => { blad = err; });
    if (blad) throw blad;
    return req;
}

test("walidacja filtrow dziennika audytowego", () => {
    assert.deepEqual(sprawdz(walidujListe, { query: {} }).filtr,
        { pracownik_id: null, akcja: null, data_od: null, data_do: null, przed_id: null, limit: 50 });
    assert.deepEqual(sprawdz(walidujListe, { query: { pracownik_id: "1", akcja: "LOGOWANIE",
        data_od: "2024-02-29", data_do: "2024-03-01", przed_id: "9", limit: "10" } }).filtr,
        { pracownik_id: "1", akcja: "LOGOWANIE", data_od: "2024-02-29", data_do: "2024-03-01", przed_id: "9", limit: 10 });
    for (const query of [{ limit: "0" }, { limit: "101" }, { limit: ["10"] }, { akcja: "x' OR 1=1" },
        { data_od: "2025-02-29" }, { data_od: "2025-03-01", data_do: "2025-01-01" },
        { pracownik_id: "0" }, { przed_id: "9223372036854775808" }, { zakres: "inny" }])
        assert.throws(() => sprawdz(walidujListe, { query }), { status: 400 });
    assert.throws(() => sprawdz(walidujId, { params: { id: "-1" } }), { status: 400 });
});
