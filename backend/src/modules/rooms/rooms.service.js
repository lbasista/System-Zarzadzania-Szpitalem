import * as repo from "./rooms.repository.js";
import { zakresOddzialow } from "../departments/departments.service.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function sprawdzWynik(sala) {
    if (!sala) throw new AppError(404, "Nie znaleziono sali");
    return sala;
}

async function zmiana(autor, uprawnienie, fn) {
    try {
        return await repo.transakcja(async klient => {
            const pracownik = await repo.znajdzAutora(klient, autor);
            if (!pracownik?.aktywny || !maUprawnienie(pracownik.rola, uprawnienie))
                throw new AppError(403, "Brak wymaganych uprawnien");
            return fn(klient, pracownik);
        });
    } catch (err) {
        if (err.code === "23505" && err.constraint === "uq_sala_numer")
            throw new AppError(409, "Numer sali jest juz zajety w tym oddziale");
        if (err.code === "23503" && err.constraint === "sala_oddzial_id_fkey")
            throw new AppError(400, "Nieprawidlowy oddzial");
        throw err;
    }
}

export function listaSal(uzytkownik, filtr = null) {
    const zakres = zakresOddzialow(uzytkownik);
    if (zakres !== null && filtr !== null && filtr !== zakres)
        throw new AppError(403, "Brak dostepu do oddzialu");
    return repo.pobierzSale(zakres ?? filtr);
}

export async function pobierzSale(id, uzytkownik) {
    return sprawdzWynik(await repo.znajdzSale(id, zakresOddzialow(uzytkownik)));
}

export function utworzSale(dane, autor) {
    return zmiana(autor, "struktura:zarzadzaj", async klient => {
        const sala = await repo.dodajSale(klient, dane);
        await repo.zapiszAudyt(klient, "DODANIE_SALI", null, sala, autor);
        return sala;
    });
}

export function aktualizujSale(id, dane, autor) {
    return zmiana(autor, "struktura:zarzadzaj", async klient => {
        const poprzednia = sprawdzWynik(await repo.znajdzSale(id, null, klient, true));
        const sala = await repo.edytujSale(klient, id, { ...poprzednia, ...dane });
        await repo.zapiszAudyt(klient, "EDYCJA_SALI", poprzednia, sala, autor);
        return sala;
    });
}

export function zmienStatusSali(id, status, autor) {
    return zmiana(autor, "sale:wylacz", async (klient, pracownik) => {
        if (!pracownik.oddzial_id)
            throw new AppError(403, "Brak dostepu do oddzialu");
        const poprzednia = sprawdzWynik(await repo.znajdzSale(id, String(pracownik.oddzial_id), klient, true));
        if (poprzednia.wylaczona_z_uzytku === status) return poprzednia;

        if (status) {
            // Najpierw sala, potem lozka.
            const lozka = await repo.zablokujLozka(klient, id);
            if (lozka.some(l => l.status === "Zajete") || await repo.czyAktywnyPobyt(klient, id))
                throw new AppError(409, "Nie mozna wylaczyc sali z pacjentami");
        }

        const sala = await repo.ustawStatus(klient, id, status);
        await repo.zapiszAudyt(klient, status ? "WYLACZENIE_SALI" : "WLACZENIE_SALI", poprzednia, sala, autor);
        return sala;
    });
}
