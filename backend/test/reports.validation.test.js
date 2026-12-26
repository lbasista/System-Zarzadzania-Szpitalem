import test from "node:test";
import assert from "node:assert/strict";
import { walidujKoszt } from "../src/modules/reports/reports.validation.js";
import { raportPdf } from "../src/modules/reports/reports.pdf.js";

test("walidacja kosztu oddzialu", () => {
    const body = { oddzial_id: 1, kwota: "124.50", opis: " Materialy " };
    let blad;
    const req = { body };
    walidujKoszt(req, {}, err => { blad = err; });
    assert.equal(blad, undefined);
    assert.deepEqual(req.daneKosztu, { oddzial_id: "1", kwota: "124.50", opis: "Materialy" });
    for (const dane of [{ ...body, kwota: "0" }, { ...body, kwota: "-5" }, { ...body, kwota: "1.005" },
        { ...body, kwota: "10000000000" }, { ...body, oddzial_id: "0" }, { ...body, opis: "" }]) {
        walidujKoszt({ body: dane }, {}, err => { blad = err; });
        assert.equal(blad.status, 400);
    }
});

test("generator PDF z mapa polskich znakow i poprawnym xref", () => {
    const oddzial = { nazwa: "Zażółć gęślą jaźń", lozka_razem: 2, lozka_czynne: 2, lozka_zajete: 1,
        lozka_dostepne: 1, lozka_do_dezynfekcji: 0, oblozenie_procent: 50, przyjecia_wstrzymane: false,
        aktywne_pobyty: 1, zakonczone_pobyty: 0, odrzucone_proby: 0, pacjenci_z_odmowa: 0,
        badania: 0, badania_z_wynikiem: 0, zabiegi: 0, koszt_pln: "0.00", liczba_kosztow: 0 };
    const pdf = raportPdf({ data: "2026-12-26", oddzialy: Array.from({ length: 10 }, () => oddzial) }).toString("utf8");
    assert.ok(pdf.startsWith("%PDF-1.4\n"));
    assert.match(pdf, /\/Count [2-9]/);
    assert.match(pdf, /<8d> <015b>/); // ś
    const xref = Number(pdf.match(/startxref\n(\d+)/)[1]);
    assert.equal(pdf.slice(xref, xref + 4), "xref");
    assert.ok(pdf.endsWith("%%EOF\n"));
});
