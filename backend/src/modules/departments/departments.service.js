import * as repo from "./departments.repository.js";
import { ROLE } from "../../constants/roles.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

export function zakresOddzialow(uzytkownik) {
    if (maUprawnienie(uzytkownik.rola, "struktura:zarzadzaj") ||
        maUprawnienie(uzytkownik.rola, "przyjecia:kwalifikuj"))
        return null;
    if (!Object.values(ROLE).includes(uzytkownik.rola) || !uzytkownik.oddzial_id)
        throw new AppError(403, "Brak dostepu do oddzialu");
    return String(uzytkownik.oddzial_id);
}

function sprawdzZakres(id, zakres) {
    if (zakres !== null && String(id) !== String(zakres))
        throw new AppError(403, "Brak dostepu do oddzialu");
}

function sprawdzWynik(oddzial) {
    if (!oddzial) throw new AppError(404, "Nie znaleziono oddzialu");
    return oddzial;
}

export function listaOddzialow(uzytkownik) {
    return repo.pobierzOddzialy(zakresOddzialow(uzytkownik));
}

export async function pobierzOddzial(id, uzytkownik) {
    sprawdzZakres(id, zakresOddzialow(uzytkownik));
    return sprawdzWynik(await repo.znajdzOddzial(id));
}

export function utworzOddzial(nazwa, uzytkownik) {
    return repo.dodajOddzial(nazwa, uzytkownik.id);
}

export async function aktualizujOddzial(id, nazwa, uzytkownik) {
    return sprawdzWynik(await repo.edytujOddzial(id, nazwa, uzytkownik.id));
}

export async function ustawStatusPrzyjec(id, status, uzytkownik) {
    if (!uzytkownik.oddzial_id)
        throw new AppError(403, "Brak dostepu do oddzialu");
    sprawdzZakres(id, String(uzytkownik.oddzial_id));
    return sprawdzWynik(await repo.zmienStatusOddzialu(id, status, uzytkownik.id));
}
