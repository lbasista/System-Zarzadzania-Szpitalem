import test from "node:test";
import assert from "node:assert/strict";
import { zaloguj, pobierzProfil, wyloguj } from "../src/api/auth.js";

const json = (body, status = 200) => Response.json(body, { status });

for (const [identyfikator, pole] of [[" lekarz@zszs.pl ", "email"], [" lekarz ", "login"]]) {
    test(`logowanie: ${pole}, profil i token`, async t => {
        const user = { id: "2", imie: "Anna", nazwisko: "Demo", rola: "Lekarz" };
        let licznik = 0;
        t.mock.method(globalThis, "fetch", async (url, opts) => {
            if (++licznik === 1) {
                assert.equal(url, "/api/auth/login");
                assert.equal(opts.method, "POST");
                assert.deepEqual(JSON.parse(opts.body), { [pole]: identyfikator.trim(), haslo: "haslo123" });
                return json({ token: "token-testowy", rola: "Lekarz" });
            }
            assert.equal(url, "/api/auth/me");
            assert.equal(opts.headers.Authorization, "Bearer token-testowy");
            return json(user);
        });
        assert.deepEqual(await zaloguj(identyfikator, "haslo123"), { token: "token-testowy", user });
        assert.equal(licznik, 2);
    });
}

test("błędne dane logowania", async t => {
    t.mock.method(globalThis, "fetch", async () => json({ blad: "Nieprawidlowy email lub haslo" }, 401));
    await assert.rejects(zaloguj("lekarz", "zle"), { status: 401 });
});

test("wygasła sesja", async t => {
    t.mock.method(globalThis, "fetch", async () => json({ blad: "Sesja wygasla" }, 401));
    await assert.rejects(pobierzProfil("token"), { status: 401 });
});

test("wylogowanie HTTP 204", async t => {
    t.mock.method(globalThis, "fetch", async (url, opts) => {
        assert.equal(url, "/api/auth/logout");
        assert.equal(opts.method, "POST");
        assert.equal(opts.headers.Authorization, "Bearer token");
        return new Response(null, { status: 204 });
    });
    await wyloguj("token");
});

test("wylogowanie nieważnej sesji", async t => {
    t.mock.method(globalThis, "fetch", async () => json({}, 401));
    await wyloguj("token");
});

test("błąd sieci", async t => {
    t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
    await assert.rejects(zaloguj("lekarz", "haslo123"), { status: 0 });
});

test("nieudany profil po logowaniu unieważnia sesję", async t => {
    const sciezki = [];
    t.mock.method(globalThis, "fetch", async (url) => {
        sciezki.push(url);
        if (url.endsWith("/login")) return json({ token: "token" });
        if (url.endsWith("/me")) return json({}, 500);
        return new Response(null, { status: 204 });
    });
    await assert.rejects(zaloguj("lekarz", "haslo123"), { status: 500 });
    assert.deepEqual(sciezki, ["/api/auth/login", "/api/auth/me", "/api/auth/logout"]);
});
