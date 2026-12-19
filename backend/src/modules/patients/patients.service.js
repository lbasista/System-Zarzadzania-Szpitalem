import * as repo from "./patients.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function rodzajDanych(rola) {
    if (maUprawnienie(rola, "przyjecia:kwalifikuj")) return "lekarz";
    if (maUprawnienie(rola, "lozka:przypisz")) return "pielegniarka";
    if (maUprawnienie(rola, "transport:realizuj")) return "sanitariusz";
    throw new AppError(403, "Brak wymaganych uprawnien");
}

async function operacja(autor, uprawnienie, fn) {
    try {
        return await transakcja(async klient => {
            const pracownik = await znajdzAutora(klient, autor);
            if (!pracownik?.aktywny || (uprawnienie && !maUprawnienie(pracownik.rola, uprawnienie)))
                throw new AppError(403, "Brak wymaganych uprawnien");
            const rodzaj = rodzajDanych(pracownik.rola);
            if (!pracownik.oddzial_id) throw new AppError(403, "Brak dostepu do oddzialu");
            return fn(klient, String(pracownik.oddzial_id), rodzaj);
        });
    } catch (err) {
        if (err.code === "23505" && err.constraint === "pacjent_pesel_key")
            throw new AppError(409, "Pacjent o podanym PESEL juz istnieje");
        throw err;
    }
}

function sprawdzWynik(pacjent) {
    if (!pacjent) throw new AppError(404, "Nie znaleziono pacjenta");
    return pacjent;
}

async function audytListy(klient, akcja, lista, autor, kryterium) {
    await repo.zapiszAudyt(klient, akcja, {
        kryterium, pacjenci_id: lista.map(p => p.id),
    }, autor);
    return lista;
}

export function listaPacjentow(autor, strona) {
    return operacja(autor, null, async (klient, oddzial, rodzaj) => {
        const lista = await repo.pobierzPacjentow(klient, oddzial, rodzaj, strona);
        return audytListy(klient, "LISTA_PACJENTOW", lista, autor, "oddzial");
    });
}

export function szukajPacjentow(autor, filtr) {
    return operacja(autor, null, async (klient, oddzial, rodzaj) => {
        if (rodzaj === "sanitariusz" && filtr.pesel !== null)
            throw new AppError(403, "Brak wymaganych uprawnien");
        const lista = rodzaj === "lekarz"
            ? await repo.szukajWRejestrze(klient, filtr)
            : await repo.pobierzPacjentow(klient, oddzial, rodzaj, filtr);
        return audytListy(klient, "SZUKANIE_PACJENTA", lista, autor, filtr.pesel !== null ? "pesel" : "nazwisko");
    });
}

export function pobierzPacjenta(id, autor) {
    return operacja(autor, null, async (klient, oddzial, rodzaj) => {
        const pacjent = sprawdzWynik(await repo.znajdzPacjenta(
            klient, id, oddzial, rodzaj, rodzaj === "lekarz",
        ));
        await repo.zapiszAudyt(klient, "ODCZYT_PACJENTA", { pacjent_id: id }, autor);
        return pacjent;
    });
}

export function utworzPacjenta(dane, autor) {
    return operacja(autor, "przyjecia:kwalifikuj", async klient => {
        const pacjent = await repo.dodajPacjenta(klient, dane);
        await repo.zapiszAudyt(klient, "DODANIE_PACJENTA", { pacjent_id: pacjent.id }, autor);
        return pacjent;
    });
}

export function aktualizujPacjenta(id, dane, autor) {
    return operacja(autor, "karty:edytuj", async (klient, oddzial, rodzaj) => {
        sprawdzWynik(await repo.znajdzPacjenta(klient, id, oddzial, rodzaj, true, true));
        const poprzedni = sprawdzWynik(await repo.znajdzPacjenta(klient, id, oddzial, rodzaj, true));
        const pacjent = await repo.edytujPacjenta(klient, id, { ...poprzedni, ...dane });
        await repo.zapiszAudyt(klient, "EDYCJA_PACJENTA", { pacjent_id: id, pola: Object.keys(dane) }, autor);
        return pacjent;
    });
}
