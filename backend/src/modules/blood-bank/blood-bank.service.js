import * as repo from "./blood-bank.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function operacja(autor, fn) {
    return transakcja(async klient => {
        const pracownik = await znajdzAutora(klient, autor);
        if (!pracownik?.aktywny || !pracownik.oddzial_id ||
            !maUprawnienie(pracownik.rola, "krew:zamow"))
            throw new AppError(403, "Brak wymaganych uprawnien");
        return fn(klient, String(pracownik.oddzial_id));
    });
}

export function listaZamowien(autor) {
    return operacja(autor, (klient, oddzial) => repo.pobierzZamowienia(klient, oddzial));
}

export function pobierzZamowienie(id, autor) {
    return operacja(autor, async (klient, oddzial) => {
        const zamowienie = await repo.znajdzZamowienie(klient, id, oddzial);
        if (!zamowienie) throw new AppError(404, "Nie znaleziono zamowienia krwi");
        return zamowienie;
    });
}

export function zamowKrew(dane, autor) {
    return operacja(autor, async (klient, oddzial) => {
        const zamowienie = await repo.dodajZamowienie(klient, dane, oddzial, autor);
        await zapiszAudyt(klient, "ZAMOWIENIE_KRWI", {
            zamowienie_id: zamowienie.id, grupa_krwi: dane.grupa_krwi, ilosc: dane.ilosc,
        }, autor);
        return zamowienie;
    });
}
