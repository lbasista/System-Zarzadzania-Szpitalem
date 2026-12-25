import * as repo from "./logistics.repository.js";
import { zablokujPobyt } from "../admissions/admissions.repository.js";
import { znajdzBadanie } from "../examinations/examinations.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { ROLE } from "../../constants/roles.js";
import { AppError } from "../../utils/errors.js";

function kliniczny(rola) {
    return maUprawnienie(rola, "badania:zlec") || maUprawnienie(rola, "probki:pobierz");
}

function sprawdzZlecenie(zlecenie) {
    if (!zlecenie) throw new AppError(404, "Nie znaleziono zlecenia");
    return zlecenie;
}

async function operacja(autor, fn) {
    try {
        return await transakcja(async klient => {
            const pracownik = await znajdzAutora(klient, autor);
            if (!pracownik?.aktywny || !pracownik.oddzial_id) throw new AppError(403, "Brak wymaganych uprawnien");
            const rola = pracownik.rola;
            let dostep;
            if (rola === ROLE.DYREKTOR) dostep = [true, null, null];
            else if (kliniczny(rola)) dostep = [false, String(pracownik.oddzial_id), null];
            else if (maUprawnienie(rola, "transport:realizuj")) dostep = [false, null, String(autor)];
            else throw new AppError(403, "Brak wymaganych uprawnien");
            return fn(klient, pracownik, dostep);
        });
    } catch (err) {
        if (err.code === "23505" && err.constraint === "zlecenie_logistyczne_zlecenie_badania_id_key")
            throw new AppError(409, "Badanie ma juz zlecenie logistyczne");
        throw err;
    }
}

function widokDlaRoli(pracownik, zlecenie) {
    if (pracownik.rola !== ROLE.DYREKTOR) return zlecenie;
    const { pacjent_id, karta_pobytu_id, zlecenie_badania_id, ...status } = zlecenie;
    return status;
}

export function listaZlecen(autor, filtr) {
    return operacja(autor, async (klient, pracownik, dostep) => {
        if (pracownik.rola === ROLE.DYREKTOR && filtr.karta_pobytu_id !== null)
            throw new AppError(403, "Brak wymaganych uprawnien");
        const zlecenia = await repo.pobierzZlecenia(klient, dostep, filtr);
        await zapiszAudyt(klient, "LISTA_ZLECEN_LOGISTYCZNYCH", { liczba: zlecenia.length }, autor);
        return zlecenia.map(z => widokDlaRoli(pracownik, z));
    });
}

export function pobierzZlecenie(id, autor) {
    return operacja(autor, async (klient, pracownik, dostep) => {
        const zlecenie = sprawdzZlecenie(await repo.znajdzZlecenie(klient, id, dostep));
        await zapiszAudyt(klient, "ODCZYT_ZLECENIA_LOGISTYCZNEGO", { zlecenie_id: id }, autor);
        return widokDlaRoli(pracownik, zlecenie);
    });
}

export function utworzZlecenie(dane, autor) {
    return operacja(autor, async (klient, pracownik, dostep) => {
        if (!kliniczny(pracownik.rola)) throw new AppError(403, "Brak wymaganych uprawnien");
        const oddzial = String(pracownik.oddzial_id);
        const pobyt = await zablokujPobyt(klient, dane.karta_pobytu_id, oddzial);
        if (!pobyt) throw new AppError(404, "Nie znaleziono karty pobytu");
        if (pobyt.data_wypisu !== null) throw new AppError(409, "Pobyt jest zakonczony");
        const sanitariusz = await znajdzAutora(klient, dane.sanitariusz_id);
        if (!sanitariusz?.aktywny || sanitariusz.rola !== ROLE.SANITARIUSZ || String(sanitariusz.oddzial_id) !== oddzial)
            throw new AppError(404, "Nie znaleziono aktywnego sanitariusza oddzialu");

        if (dane.zlecenie_badania_id !== null) {
            const badanie = await znajdzBadanie(klient, dane.zlecenie_badania_id, oddzial);
            if (!badanie || String(badanie.karta_pobytu_id) !== dane.karta_pobytu_id)
                throw new AppError(404, "Nie znaleziono badania pacjenta");
            if (dane.typ === "Transport materialu" && !badanie.material_pobrany)
                throw new AppError(409, "Nie pobrano materialu");
        }
        const id = await repo.dodajZlecenie(klient, dane);
        await zapiszAudyt(klient, "DODANIE_ZLECENIA_LOGISTYCZNEGO", { zlecenie_id: id }, autor);
        return repo.znajdzZlecenie(klient, id, dostep);
    });
}

export function zmienStatusZlecenia(id, status, autor) {
    return operacja(autor, async (klient, pracownik, dostep) => {
        if (!maUprawnienie(pracownik.rola, "transport:realizuj")) throw new AppError(403, "Brak wymaganych uprawnien");
        const zlecenie = sprawdzZlecenie(await repo.znajdzZlecenie(klient, id, dostep));
        if (zlecenie.status === status) return zlecenie;
        const poprawny = zlecenie.status === "Zamowiony" &&
                (status === "W_Drodze" || (zlecenie.typ === "Mycie pacjenta" && status === "Zrealizowany")) ||
            zlecenie.status === "W_Drodze" && status === "Zrealizowany";
        if (!poprawny) throw new AppError(409, "Nieprawidlowa zmiana statusu");
        if (!await repo.ustawStatus(klient, id, zlecenie.status, status, autor))
            throw new AppError(409, "Status zlecenia zostal zmieniony");
        await zapiszAudyt(klient, "STATUS_ZLECENIA_LOGISTYCZNEGO", { zlecenie_id: id, status }, autor);
        return repo.znajdzZlecenie(klient, id, dostep);
    });
}
