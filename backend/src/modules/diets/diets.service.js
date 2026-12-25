import * as repo from "./diets.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

export function generujRaport(autor) {
    return transakcja(async klient => {
        const pracownik = await znajdzAutora(klient, autor);
        if (!pracownik?.aktywny || !pracownik.oddzial_id || !maUprawnienie(pracownik.rola, "diety:raport"))
            throw new AppError(403, "Brak wymaganych uprawnien");
        const oddzial = String(pracownik.oddzial_id);
        const dane = await repo.pobierzOddzial(klient, oddzial);
        if (!dane) throw new AppError(404, "Nie znaleziono oddzialu");
        const diety = await repo.podsumujDiety(klient, oddzial);
        const liczba_pacjentow = diety.reduce((suma, p) => suma + p.liczba_pacjentow, 0);
        await zapiszAudyt(klient, "RAPORT_DIET", { oddzial_id: oddzial, data: dane.data, liczba_pacjentow }, autor);
        return { ...dane, liczba_pacjentow, diety };
    });
}

// CSV dla kuchni: tylko zbiorcze liczby, bez danych osobowych pacjentow.
function poleCsv(wartosc) {
    let tekst = String(wartosc);
    if (/^\s*[=+\-@]/.test(tekst) || /^[\t\r\n]/.test(tekst)) tekst = "'" + tekst;
    return '"' + tekst.replaceAll('"', '""') + '"';
}

export function raportCsv(raport) {
    const pozycje = raport.diety.length ? raport.diety : [{ dieta: "Brak aktywnych pacjentow", liczba_pacjentow: 0 }];
    const wiersze = pozycje.map(p => [
        raport.data, raport.oddzial, p.dieta ?? "Brak przypisanej diety", p.liczba_pacjentow,
    ].map(poleCsv).join(";"));
    return "\uFEFFData;Oddzial;Dieta;Liczba pacjentow\r\n" + wiersze.join("\r\n") + "\r\n";
}
