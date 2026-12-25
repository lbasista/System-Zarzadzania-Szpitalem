import * as repo from "./notifications.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function operacja(autor, fn) {
    return transakcja(async klient => {
        const pracownik = await znajdzAutora(klient, autor);
        if (!pracownik?.aktywny || !pracownik.oddzial_id)
            throw new AppError(403, "Brak wymaganych uprawnien");
        return fn(klient, pracownik.rola, String(pracownik.oddzial_id));
    });
}

export function listaPowiadomien(autor) {
    return operacja(autor, async (klient, rola, oddzial) => {
        const lista = [];
        const ma = uprawnienie => maUprawnienie(rola, uprawnienie);
        const dodaj = async (typ, wynik) => {
            lista.push(...(await wynik).map(p => ({ typ, ...p })));
        };
        // Biezace zadania sa odczytywane ze zrodlowych tabel. Nie duplikujemy ich stanu.
        if (ma("alerty:odbierz")) await dodaj("WYNIK_KRYTYCZNY", repo.alertyKrytyczne(klient, autor, oddzial));
        if (ma("lozka:przypisz")) {
            await dodaj("PRZYJECIE_CITO", repo.przyjeciaCito(klient, oddzial));
            await dodaj("LOZKO_GOTOWE", repo.dezynfekcja(klient, oddzial, true));
        }
        if (ma("dezynfekcja:wykonaj"))
            await dodaj("DEZYNFEKCJA", repo.dezynfekcja(klient, oddzial, false));
        if (ma("leki:odbierz")) await dodaj("LEKI_DO_ODBIORU", repo.lekiDoOdbioru(klient, oddzial));
        if (ma("transport:realizuj")) await dodaj("ZLECENIE_LOGISTYCZNE", repo.transporty(klient, autor));
        if (ma("dezynfekcja:nadzoruj")) {
            await dodaj("NISKI_STAN_LEKOW", repo.niskiStanLekow(klient, oddzial));
            await dodaj("OPOZNIONE_CITO", repo.opoznioneTransporty(klient, oddzial));
        }
        await zapiszAudyt(klient, "LISTA_POWIADOMIEN", { liczba: lista.length }, autor);
        return lista;
    });
}

export function odczytajAlert(id, autor) {
    return operacja(autor, async (klient, rola, oddzial) => {
        if (!maUprawnienie(rola, "alerty:odbierz")) throw new AppError(403, "Brak wymaganych uprawnien");
        const alert = await repo.potwierdzAlert(klient, id, autor, oddzial);
        if (!alert) throw new AppError(404, "Nie znaleziono alertu krytycznego");
        await zapiszAudyt(klient, "ODCZYT_ALERTU_KRYTYCZNEGO", { badanie_id: id }, autor);
        return alert;
    });
}
