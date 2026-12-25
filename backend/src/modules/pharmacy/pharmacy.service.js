import * as repo from "./pharmacy.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function operacja(autor, uprawnienia, fn) {
    return transakcja(async klient => {
        const pracownik = await znajdzAutora(klient, autor);
        if (!pracownik?.aktywny || !pracownik.oddzial_id ||
            !uprawnienia.some(u => maUprawnienie(pracownik.rola, u)))
            throw new AppError(403, "Brak wymaganych uprawnien");
        return fn(klient, String(pracownik.oddzial_id), pracownik.rola);
    });
}

const odczyt = ["leki:stan", "leki:zamow"];

async function lekOddzialowy(klient, id, oddzial, blokada = false) {
    const lek = await repo.znajdzLek(klient, id, oddzial, blokada);
    if (!lek) throw new AppError(404, "Nie znaleziono leku");
    return lek;
}

export function listaLekow(autor) {
    return operacja(autor, odczyt, (klient, oddzial) => repo.pobierzLeki(klient, oddzial));
}

export function alerty(autor) {
    return operacja(autor, ["leki:zamow"], (klient, oddzial) => repo.pobierzLeki(klient, oddzial, true));
}

export function pobierzLek(id, ilosc, autor) {
    return operacja(autor, ["leki:stan"], async (klient, oddzial) => {
        await lekOddzialowy(klient, id, oddzial, true);
        const lek = await repo.zmienStan(klient, id, oddzial, -ilosc);
        if (!lek) throw new AppError(409, "Brak wystarczajacej ilosci leku; zloz pilne zamowienie");
        await zapiszAudyt(klient, "POBRANIE_LEKU", { lek_id: id, ilosc }, autor);
        return lek;
    });
}

export function zamowLek(id, ilosc, autor) {
    return operacja(autor, ["leki:zamow"], async (klient, oddzial) => {
        await lekOddzialowy(klient, id, oddzial, true);
        const zamowienie = await repo.dodajZamowienie(klient, id, ilosc, autor);
        await zapiszAudyt(klient, "ZAMOWIENIE_LEKU", { zamowienie_id: zamowienie.id, lek_id: id, ilosc }, autor);
        return zamowienie;
    });
}

export function listaZamowien(autor) {
    return operacja(autor, [...odczyt, "leki:odbierz"], (klient, oddzial, rola) =>
        repo.pobierzZamowienia(klient, oddzial, maUprawnienie(rola, "leki:odbierz")));
}

export function odbierzZamowienie(id, autor) {
    return operacja(autor, ["leki:odbierz"], async (klient, oddzial) => {
        const zamowienie = await repo.znajdzZamowienie(klient, id, oddzial);
        if (!zamowienie) throw new AppError(404, "Nie znaleziono zamowienia");
        if (zamowienie.status !== "Do_odbioru")
            throw new AppError(409, "Zamowienie zostalo juz odebrane");
        const lek = await repo.zmienStan(klient, zamowienie.lek_id, oddzial, zamowienie.ilosc);
        if (!lek) throw new AppError(409, "Przekroczono dopuszczalny stan magazynowy");
        const odebrane = await repo.potwierdzOdbior(klient, id, autor);
        if (!odebrane) throw new AppError(409, "Zamowienie zostalo juz odebrane");
        await zapiszAudyt(klient, "ODBIOR_LEKU", { zamowienie_id: id, lek_id: lek.id, ilosc: zamowienie.ilosc }, autor);
        return { zamowienie: odebrane, lek };
    });
}
