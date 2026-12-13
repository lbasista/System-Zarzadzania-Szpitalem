import test from "node:test";
import assert from "node:assert/strict";
import { walidujLogowanie } from "../src/modules/auth/auth.validation.js";

for (const [nazwa, body, oczekiwany] of [
    ["email", { email: " a@zszs.pl ", haslo: "haslo123" }, "a@zszs.pl"],
    ["login", { login: "lekarz1", haslo: "haslo123" }, "lekarz1"],
    ["brak body", undefined, null],
    ["brak hasla", { email: "a@zszs.pl" }, null],
    ["dwa identyfikatory", { email: "a@zszs.pl", login: "a", haslo: "x" }, null],
    ["niepoprawny typ", { email: 123, haslo: "x" }, null],
    ["puste haslo", { login: "a", haslo: " " }, null],
    ["limit bcrypt", { login: "a", haslo: "ą".repeat(37) }, null],
    ["72 bajty", { login: "a", haslo: "ą".repeat(36) }, "a"],
]) {
    test(nazwa, () => {
        const req = { body };
        let wywolania = 0;
        walidujLogowanie(req, {}, err => {
            wywolania++;
            if (oczekiwany === null) assert.equal(err.status, 400);
            else {
                assert.equal(err, undefined);
                assert.deepEqual(req.daneLogowania, { identyfikator: oczekiwany, haslo: body.haslo });
            }
        });
        assert.equal(wywolania, 1);
    });
}
