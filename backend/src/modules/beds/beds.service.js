import * as repo from "./beds.repository.js";
import { transakcja, znajdzAutora, znajdzSale, zapiszAudyt } from "../rooms/rooms.repository.js";
import { zakresOddzialow } from "../departments/departments.service.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function sprawdzWynik(lozko) {
    if (!lozko) throw new AppError(404, "Nie znaleziono lozka lub sali");
    return lozko;
}

async function zmiana(autor, uprawnienie, fn) {
    try {
        return await transakcja(async klient => {
            const pracownik = await znajdzAutora(klient, autor);
            if (!pracownik?.aktywny || !maUprawnienie(pracownik.rola, uprawnienie))
                throw new AppError(403, "Brak wymaganych uprawnien");
            if (!pracownik.oddzial_id) throw new AppError(403, "Brak dostepu do oddzialu");
            return fn(klient, pracownik, String(pracownik.oddzial_id));
        });
    } catch (err) {
        if (err.code === "23505" && err.constraint === "uq_lozko_numer")
            throw new AppError(409, "Numer lozka jest juz zajety w tej sali");
        throw err;
    }
}

async function zablokuj(klient, id, zakres) {
    const salaId = sprawdzWynik(await repo.znajdzSaleLozka(klient, id, zakres));
    // Najpierw sala, potem lozko.
    sprawdzWynik(await znajdzSale(salaId, zakres, klient, true));
    return sprawdzWynik(await repo.zablokujLozko(klient, id, salaId));
}

async function sprawdzPobyt(klient, id) {
    if (await repo.czyAktywnyPobyt(klient, id))
        throw new AppError(409, "Lozko jest przypisane do aktywnego pobytu");
}

async function zapisz(klient, akcja, poprzednie, lozko, autor, zakres) {
    await zapiszAudyt(klient, akcja, poprzednie, lozko, autor);
    return repo.znajdzLozko(lozko.id, zakres, klient);
}

export function listaLozek(uzytkownik, filtr = {}) {
    const zakres = zakresOddzialow(uzytkownik);
    if (zakres !== null && filtr.oddzial_id != null && filtr.oddzial_id !== zakres)
        throw new AppError(403, "Brak dostepu do oddzialu");
    return repo.pobierzLozka({
        oddzial_id: zakres ?? filtr.oddzial_id ?? null,
        sala_id: filtr.sala_id ?? null,
        status: filtr.status ?? null,
        dostepne: filtr.dostepne ?? null,
        dezynfekcja_zakonczona: filtr.dezynfekcja_zakonczona ?? null,
    });
}

export async function pobierzLozko(id, uzytkownik) {
    return sprawdzWynik(await repo.znajdzLozko(id, zakresOddzialow(uzytkownik)));
}

export function utworzLozko(dane, autor) {
    return zmiana(autor, "lozka:zarzadzaj", async (klient, pracownik, zakres) => {
        sprawdzWynik(await znajdzSale(dane.sala_id, zakres, klient, true));
        const lozko = await repo.dodajLozko(klient, dane);
        return zapisz(klient, "DODANIE_LOZKA", null, lozko, autor, zakres);
    });
}

export function aktualizujLozko(id, dane, autor) {
    return zmiana(autor, "lozka:zarzadzaj", async (klient, pracownik, zakres) => {
        const poprzednie = await zablokuj(klient, id, zakres);
        if (poprzednie.status === "Zajete") throw new AppError(409, "Lozko jest zajete");
        await sprawdzPobyt(klient, id);
        const lozko = await repo.edytujLozko(klient, id, dane.numer);
        return zapisz(klient, "EDYCJA_LOZKA", poprzednie, lozko, autor, zakres);
    });
}

export function zmienStatusLozka(id, status, autor) {
    return zmiana(autor, "lozka:status", async (klient, pracownik, zakres) => {
        const poprzednie = await zablokuj(klient, id, zakres);
        const aktualny = poprzednie.status;
        if ((status === "Wylaczone" || aktualny === "Wylaczone") &&
            !maUprawnienie(pracownik.rola, "lozka:zarzadzaj"))
            throw new AppError(403, "Brak wymaganych uprawnien");
        await sprawdzPobyt(klient, id);

        if (status === "Wolne") {
            if (aktualny === "Wolne") return repo.znajdzLozko(id, zakres, klient);
            if (aktualny !== "Do_Dezynfekcji" || !poprzednie.dezynfekcja_zakonczona)
                throw new AppError(409, "Wymagane zakonczenie dezynfekcji");
        } else if (status === "Wylaczone") {
            if (aktualny === "Zajete") throw new AppError(409, "Lozko jest zajete");
            if (aktualny === status) return repo.znajdzLozko(id, zakres, klient);
        } else if (status === "Do_Dezynfekcji") {
            if (aktualny === status && !poprzednie.dezynfekcja_zakonczona)
                return repo.znajdzLozko(id, zakres, klient);
        } else {
            throw new AppError(400, "Nieprawidlowy status lozka");
        }

        const lozko = await repo.ustawStatus(klient, id, status, false);
        return zapisz(klient, "STATUS_LOZKA", poprzednie, lozko, autor, zakres);
    });
}

export function zakonczDezynfekcje(id, autor) {
    return zmiana(autor, "dezynfekcja:wykonaj", async (klient, pracownik, zakres) => {
        const poprzednie = await zablokuj(klient, id, zakres);
        await sprawdzPobyt(klient, id);
        if (poprzednie.status !== "Do_Dezynfekcji")
            throw new AppError(409, "Lozko nie oczekuje na dezynfekcje");
        if (poprzednie.dezynfekcja_zakonczona) return repo.znajdzLozko(id, zakres, klient);
        const lozko = await repo.ustawStatus(klient, id, "Do_Dezynfekcji", true);
        return zapisz(klient, "ZAKONCZENIE_DEZYNFEKCJI", poprzednie, lozko, autor, zakres);
    });
}
