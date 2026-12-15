import bcrypt from "bcrypt";
import * as repo from "./employees.repository.js";
import { ROLE } from "../../constants/roles.js";
import { AppError } from "../../utils/errors.js";
import { sprawdzPWZ } from "./employees.validation.js";

function sprawdzWynik(pracownik) {
    if (!pracownik) throw new AppError(404, "Nie znaleziono pracownika");
    return pracownik;
}

async function sprawdzDyrektora(klient, autor) {
    const p = await repo.znajdzPracownika(autor, klient);
    if (!p || !p.aktywny || p.rola !== ROLE.DYREKTOR)
        throw new AppError(403, "Brak wymaganych uprawnien");
}

async function chronDyrektora(klient, poprzedni, nowy) {
    if (poprzedni.aktywny && poprzedni.rola === ROLE.DYREKTOR &&
        (!nowy.aktywny || nowy.rola !== ROLE.DYREKTOR) &&
        await repo.policzDyrektorow(klient) <= 1)
        throw new AppError(409, "Nie mozna zablokowac ani zmienic roli ostatniego aktywnego Dyrektora");
}

async function zmiana(autor, fn) {
    try {
        return await repo.transakcja(async klient => {
            await sprawdzDyrektora(klient, autor);
            return fn(klient);
        });
    } catch (err) {
        if (err.code === "23505") throw new AppError(409, "Email lub login jest juz zajety");
        if (err.code === "23503") throw new AppError(400, "Nieprawidlowe powiazanie pracownika");
        if (err.code === "23514") throw new AppError(400, "Nieprawidlowe dane pracownika");
        throw err;
    }
}

export function listaPracownikow() {
    return repo.pobierzPracownikow();
}

export async function pobierzPracownika(id) {
    return sprawdzWynik(await repo.znajdzPracownika(id));
}

export async function utworzPracownika(dane, autor) {
    const hash = await bcrypt.hash(dane.haslo, 12);
    return zmiana(autor, async klient => {
        const p = await repo.dodajPracownika(klient, dane, hash);
        await repo.zapiszAudyt(klient, "DODANIE_PRACOWNIKA", p.id, autor);
        return p;
    });
}

export function aktualizujPracownika(id, dane, autor) {
    return zmiana(autor, async klient => {
        const poprzedni = sprawdzWynik(await repo.znajdzPracownika(id, klient));
        const nowy = { ...poprzedni, ...dane };
        sprawdzPWZ(nowy);
        await chronDyrektora(klient, poprzedni, nowy);
        const p = await repo.edytujPracownika(klient, nowy);
        await repo.zapiszAudyt(klient, "EDYCJA_PRACOWNIKA", id, autor);
        return p;
    });
}

export function zmienStatus(id, aktywny, autor) {
    return zmiana(autor, async klient => {
        const poprzedni = sprawdzWynik(await repo.znajdzPracownika(id, klient));
        await chronDyrektora(klient, poprzedni, { ...poprzedni, aktywny });
        const p = await repo.ustawStatus(klient, id, aktywny);
        await repo.zapiszAudyt(klient, aktywny ? "ODBLOKOWANIE_PRACOWNIKA" : "BLOKADA_PRACOWNIKA", id, autor);
        return p;
    });
}

export async function resetujHaslo(id, haslo, autor) {
    const hash = await bcrypt.hash(haslo, 12);
    return zmiana(autor, async klient => {
        sprawdzWynik(await repo.znajdzPracownika(id, klient));
        await repo.ustawHaslo(klient, id, hash);
        await repo.zapiszAudyt(klient, "RESET_HASLA", id, autor);
    });
}
