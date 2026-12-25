import * as repo from "./examinations.repository.js";
import { zablokujPobyt } from "../admissions/admissions.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function sprawdzBadanie(badanie) {
    if (!badanie) throw new AppError(404, "Nie znaleziono badania");
    return badanie;
}

async function operacja(autor, uprawnienie, fn) {
    return transakcja(async klient => {
        const pracownik = await znajdzAutora(klient, autor);
        if (!pracownik?.aktywny || !pracownik.oddzial_id ||
            (uprawnienie ? !maUprawnienie(pracownik.rola, uprawnienie) :
                !maUprawnienie(pracownik.rola, "badania:zlec") && !maUprawnienie(pracownik.rola, "probki:pobierz")))
            throw new AppError(403, "Brak wymaganych uprawnien");
        return fn(klient, String(pracownik.oddzial_id));
    });
}

async function zablokujBadanie(klient, id, oddzial) {
    const badanie = sprawdzBadanie(await repo.znajdzBadanie(klient, id, oddzial));
    // Blokada karty chroni tez przed jednoczesnym przeniesieniem pacjenta.
    const pobyt = await zablokujPobyt(klient, badanie.karta_pobytu_id, oddzial);
    if (!pobyt) throw new AppError(404, "Nie znaleziono badania");
    return { pobyt, badanie: sprawdzBadanie(await repo.znajdzBadanie(klient, id, oddzial)) };
}

export function listaBadan(autor, filtr) {
    return operacja(autor, null, async (klient, oddzial) => {
        const badania = await repo.pobierzBadania(klient, oddzial, filtr);
        await zapiszAudyt(klient, "LISTA_BADAN", { badania_id: badania.map(b => b.id) }, autor);
        return badania;
    });
}

export function pobierzBadanie(id, autor) {
    return operacja(autor, null, async (klient, oddzial) => {
        const badanie = sprawdzBadanie(await repo.znajdzBadanie(klient, id, oddzial));
        await zapiszAudyt(klient, "ODCZYT_BADANIA", { badanie_id: id }, autor);
        return badanie;
    });
}

export function zlecBadanie(dane, autor) {
    return operacja(autor, "badania:zlec", async (klient, oddzial) => {
        const pobyt = await zablokujPobyt(klient, dane.karta_pobytu_id, oddzial);
        if (!pobyt) throw new AppError(404, "Nie znaleziono karty pobytu");
        if (pobyt.data_wypisu !== null) throw new AppError(409, "Pobyt jest zakonczony");

        const id = await repo.dodajBadanie(klient, dane, autor);
        await zapiszAudyt(klient, "ZLECENIE_BADANIA", { badanie_id: id }, autor);
        return repo.znajdzBadanie(klient, id, oddzial);
    });
}

export function potwierdzPobranie(id, autor) {
    return operacja(autor, "probki:pobierz", async (klient, oddzial) => {
        const { pobyt, badanie } = await zablokujBadanie(klient, id, oddzial);
        if (badanie.material_pobrany) return badanie;
        if (pobyt.data_wypisu !== null) throw new AppError(409, "Pobyt jest zakonczony");

        await repo.oznaczPobranie(klient, id);
        await zapiszAudyt(klient, "POBRANIE_MATERIALU", { badanie_id: id }, autor);
        return repo.znajdzBadanie(klient, id, oddzial);
    });
}

export function zapiszWynikBadania(id, dane, autor) {
    return operacja(autor, "badania:zlec", async (klient, oddzial) => {
        const { badanie } = await zablokujBadanie(klient, id, oddzial);
        if (!badanie.material_pobrany) throw new AppError(409, "Nie pobrano materialu do badania");

        await repo.zapiszWynik(klient, id, dane);
        await zapiszAudyt(klient, "WYNIK_BADANIA", { badanie_id: id, czy_krytyczny: dane.czy_krytyczny }, autor);
        return repo.znajdzBadanie(klient, id, oddzial);
    });
}
