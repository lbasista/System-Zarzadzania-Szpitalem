import * as repo from "./medical-records.repository.js";
import { UPRAWNIENIA_WPISOW } from "./medical-records.validation.js";
import { znajdzPobyt, zablokujPobyt } from "../admissions/admissions.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function sprawdzUprawnienie(rola, uprawnienie) {
    if (!maUprawnienie(rola, uprawnienie)) throw new AppError(403, "Brak wymaganych uprawnien");
}

async function operacja(autor, fn) {
    return transakcja(async klient => {
        const pracownik = await znajdzAutora(klient, autor);
        if (!pracownik?.aktywny || !pracownik.oddzial_id ||
            (!maUprawnienie(pracownik.rola, "karty:edytuj") && !maUprawnienie(pracownik.rola, "parametry:rejestruj")))
            throw new AppError(403, "Brak wymaganych uprawnien");
        return fn(klient, String(pracownik.oddzial_id), pracownik.rola);
    });
}

function sprawdzWpis(wpis) {
    if (!wpis) throw new AppError(404, "Nie znaleziono wpisu");
    return wpis;
}

function sprawdzPobyt(pobyt) {
    if (!pobyt) throw new AppError(404, "Nie znaleziono karty pobytu");
    if (pobyt.data_wypisu !== null) throw new AppError(409, "Pobyt jest zakonczony");
}

async function zablokujWpis(klient, id, oddzial) {
    const wpis = sprawdzWpis(await repo.znajdzWpis(klient, id, oddzial));
    sprawdzPobyt(await zablokujPobyt(klient, wpis.karta_pobytu_id, oddzial));
    return sprawdzWpis(await repo.znajdzWpis(klient, id, oddzial));
}

function statusPoczatkowy(typ) {
    return ["Zalecenie", "Recepta"].includes(typ) ? "Oczekuje" : "Zapisany";
}

export function listaWpisow(autor, filtr) {
    return operacja(autor, async (klient, oddzial) => {
        if (!await znajdzPobyt(klient, filtr.karta_pobytu_id, oddzial))
            throw new AppError(404, "Nie znaleziono karty pobytu");
        const wpisy = await repo.pobierzWpisy(klient, oddzial, filtr);
        await zapiszAudyt(klient, "LISTA_WPISOW_MEDYCZNYCH", { karta_id: filtr.karta_pobytu_id }, autor);
        return wpisy;
    });
}

export function pobierzWpis(id, autor) {
    return operacja(autor, async (klient, oddzial) => {
        const wpis = sprawdzWpis(await repo.znajdzWpis(klient, id, oddzial));
        await zapiszAudyt(klient, "ODCZYT_WPISU_MEDYCZNEGO", { wpis_id: id }, autor);
        return wpis;
    });
}

export function utworzWpis(dane, autor) {
    return operacja(autor, async (klient, oddzial, rola) => {
        sprawdzUprawnienie(rola, UPRAWNIENIA_WPISOW[dane.typ]);
        sprawdzPobyt(await zablokujPobyt(klient, dane.karta_pobytu_id, oddzial));
        const id = await repo.dodajWpis(klient, dane, statusPoczatkowy(dane.typ), autor);
        await zapiszAudyt(klient, "DODANIE_WPISU_MEDYCZNEGO", { wpis_id: id, typ: dane.typ }, autor);
        return repo.znajdzWpis(klient, id, oddzial);
    });
}

export function aktualizujWpis(id, tresc, autor) {
    return operacja(autor, async (klient, oddzial, rola) => {
        const wpis = await zablokujWpis(klient, id, oddzial);
        sprawdzUprawnienie(rola, UPRAWNIENIA_WPISOW[wpis.typ]);
        if (String(wpis.pracownik_id) !== String(autor)) throw new AppError(403, "Wpis moze edytowac tylko autor");
        if (["Zatwierdzony", "Zrealizowany"].includes(wpis.status))
            throw new AppError(409, "Wpis jest juz zatwierdzony lub zrealizowany");
        await repo.edytujWpis(klient, id, tresc, statusPoczatkowy(wpis.typ));
        await zapiszAudyt(klient, "EDYCJA_WPISU_MEDYCZNEGO", { wpis_id: id }, autor);
        return repo.znajdzWpis(klient, id, oddzial);
    });
}

export function realizujZalecenie(id, autor) {
    return operacja(autor, async (klient, oddzial, rola) => {
        sprawdzUprawnienie(rola, "zalecenia:realizuj");
        const wpis = await zablokujWpis(klient, id, oddzial);
        if (wpis.typ !== "Zalecenie" || wpis.status !== "Oczekuje")
            throw new AppError(409, "Brak zalecenia do realizacji");
        await repo.ustawStatus(klient, id, "Zrealizowany");
        await zapiszAudyt(klient, "REALIZACJA_ZALECENIA", { wpis_id: id }, autor);
        return repo.znajdzWpis(klient, id, oddzial);
    });
}

export function rozpatrzRecepte(id, zatwierdzony, autor) {
    return operacja(autor, async (klient, oddzial, rola) => {
        sprawdzUprawnienie(rola, "recepty:akceptuj");
        const wpis = await zablokujWpis(klient, id, oddzial);
        if (wpis.typ !== "Recepta" || wpis.status !== "Oczekuje")
            throw new AppError(409, "Brak recepty do zatwierdzenia");
        await repo.ustawStatus(klient, id, zatwierdzony ? "Zatwierdzony" : "Do_poprawy");
        await zapiszAudyt(klient, zatwierdzony ? "AKCEPTACJA_RECEPTY" : "ODRZUCENIE_RECEPTY", { wpis_id: id }, autor);
        return repo.znajdzWpis(klient, id, oddzial);
    });
}
