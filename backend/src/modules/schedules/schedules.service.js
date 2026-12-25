import * as repo from "./schedules.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { ROLE } from "../../constants/roles.js";
import { AppError } from "../../utils/errors.js";

function rolePodlegle(rola) {
    if (maUprawnienie(rola, "grafiki:lekarze")) return [ROLE.LEKARZ, ROLE.ORDYNATOR];
    if (maUprawnienie(rola, "grafiki:pielegniarki")) return [ROLE.PIELEGNIARKA, ROLE.ODDZIALOWA];
    return [];
}

async function operacja(autor, zapis, fn) {
    return transakcja(async klient => {
        if (zapis) await repo.zablokujGrafik(klient);
        const pracownik = await znajdzAutora(klient, autor);
        if (!pracownik?.aktywny || !pracownik.oddzial_id || !maUprawnienie(pracownik.rola, "grafik:wlasny"))
            throw new AppError(403, "Brak wymaganych uprawnien");
        const role = rolePodlegle(pracownik.rola);
        if (zapis && !role.length) throw new AppError(403, "Brak uprawnien do edycji grafiku");
        return fn(klient, String(pracownik.oddzial_id), role);
    });
}

function sprawdzDyzur(dyzur) {
    if (!dyzur) throw new AppError(404, "Nie znaleziono dyzuru");
    return dyzur;
}

async function sprawdzPracownika(klient, id, oddzial, role, aktywny = true) {
    const pracownik = await repo.znajdzPracownika(klient, id);
    if (!pracownik || String(pracownik.oddzial_id) !== oddzial || !role.includes(pracownik.rola))
        throw new AppError(404, "Nie znaleziono pracownika w zarzadzanym zespole");
    if (aktywny && !pracownik.aktywny) throw new AppError(409, "Pracownik jest nieaktywny");
}

async function sprawdzKolizje(klient, pracownik, dane, id = null) {
    if (await repo.czyKolizja(klient, pracownik, dane, id))
        throw new AppError(409, "Pracownik ma juz dyzur w tym czasie");
}

export function listaDyzurow(autor, filtr) {
    return operacja(autor, false, (klient, oddzial, role) =>
        repo.pobierzGrafik(klient, autor, oddzial, role, filtr));
}

export function pobierzDyzur(id, autor) {
    return operacja(autor, false, async (klient, oddzial, role) =>
        sprawdzDyzur(await repo.znajdzDyzur(klient, id, autor, oddzial, role)));
}

export function utworzDyzur(dane, autor) {
    return operacja(autor, true, async (klient, oddzial, role) => {
        await sprawdzPracownika(klient, dane.pracownik_id, oddzial, role);
        await sprawdzKolizje(klient, dane.pracownik_id, dane);
        const dyzur = await repo.dodajDyzur(klient, dane);
        await zapiszAudyt(klient, "DODANIE_DYZURU", { dyzur_id: dyzur.id, pracownik_id: dyzur.pracownik_id }, autor);
        return dyzur;
    });
}

export function aktualizujDyzur(id, dane, autor) {
    return operacja(autor, true, async (klient, oddzial, role) => {
        const dyzur = sprawdzDyzur(await repo.znajdzDyzur(klient, id, autor, oddzial, role));
        await sprawdzPracownika(klient, dyzur.pracownik_id, oddzial, role);
        await sprawdzKolizje(klient, dyzur.pracownik_id, dane, id);
        const wynik = await repo.edytujDyzur(klient, id, dane);
        await zapiszAudyt(klient, "EDYCJA_DYZURU", { dyzur_id: id, pracownik_id: wynik.pracownik_id }, autor);
        return wynik;
    });
}

export function anulujDyzur(id, autor) {
    return operacja(autor, true, async (klient, oddzial, role) => {
        const dyzur = sprawdzDyzur(await repo.znajdzDyzur(klient, id, autor, oddzial, role));
        await sprawdzPracownika(klient, dyzur.pracownik_id, oddzial, role, false);
        await repo.usunDyzur(klient, id);
        await zapiszAudyt(klient, "ANULOWANIE_DYZURU", {
            dyzur_id: id, pracownik_id: dyzur.pracownik_id, data_od: dyzur.data_od, data_do: dyzur.data_do,
        }, autor);
    });
}
