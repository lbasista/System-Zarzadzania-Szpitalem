import * as repo from "./reports.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { ROLE } from "../../constants/roles.js";
import { AppError } from "../../utils/errors.js";

function operacja(autor, uprawnienie, fn) {
    return transakcja(async klient => {
        const pracownik = await znajdzAutora(klient, autor);
        if (!pracownik?.aktywny || !maUprawnienie(pracownik.rola, uprawnienie))
            throw new AppError(403, "Brak wymaganych uprawnien");
        return fn(klient, pracownik);
    });
}

export function oblozenie(autor) {
    return operacja(autor, "oblozenie:odczyt", async (klient, pracownik) => {
        const zakres = pracownik.rola === ROLE.DYREKTOR ? null : String(pracownik.oddzial_id);
        return repo.pobierzOblozenie(klient, zakres);
    });
}

function podsumuj(oddzialy) {
    const suma = pole => oddzialy.reduce((n, o) => n + o[pole], 0);
    const czynne = suma("lozka_czynne"), zajete = suma("lozka_zajete");
    const grosze = oddzialy.reduce((n, o) => {
        const [zl, gr = ""] = o.koszt_pln.split(".");
        return n + BigInt(zl) * 100n + BigInt(gr.padEnd(2, "0"));
    }, 0n);
    return {
        lozka_razem: suma("lozka_razem"), lozka_czynne: czynne, lozka_zajete: zajete,
        lozka_dostepne: suma("lozka_dostepne"),
        oblozenie_procent: czynne ? Math.round(1000 * zajete / czynne) / 10 : null,
        odrzucone_proby: suma("odrzucone_proby"),
        koszt_pln: (grosze / 100n).toString() + "." + (grosze % 100n).toString().padStart(2, "0"),
    };
}

export function raport(autor, pdf = false) {
    return operacja(autor, pdf ? "raporty:pdf" : "statystyki:odczyt", async klient => {
        const oddzialy = await repo.pobierzStatystyki(klient);
        const data = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
        await zapiszAudyt(klient, "RAPORT", { data, format: pdf ? "PDF" : "JSON", liczba_oddzialow: oddzialy.length }, autor);
        return { data, podsumowanie: podsumuj(oddzialy), oddzialy };
    });
}

export function dodajKoszt(dane, autor) {
    return operacja(autor, "koszty:zapis", async klient => {
        const koszt = await repo.dodajKoszt(klient, dane, autor);
        if (!koszt) throw new AppError(404, "Nie znaleziono oddzialu");
        await zapiszAudyt(klient, "DODANIE_KOSZTU", { koszt_id: koszt.id, oddzial_id: koszt.oddzial_id }, autor);
        return koszt;
    });
}
