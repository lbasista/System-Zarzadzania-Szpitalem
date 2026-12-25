import test from "node:test";
import assert from "node:assert/strict";
import { walidujId } from "../src/modules/notifications/notifications.validation.js";

test("walidacja identyfikatora alertu", () => {
    let blad;
    walidujId({ params: { id: "1" } }, {}, err => { blad = err; });
    assert.equal(blad, undefined);
    for (const id of ["0", "-1", "abc", "9223372036854775808"]) {
        walidujId({ params: { id } }, {}, err => { blad = err; });
        assert.equal(blad.status, 400);
    }
});
