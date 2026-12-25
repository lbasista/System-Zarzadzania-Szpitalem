import * as repo from "./maintenance.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function sprawdzZgloszenie(zgloszenie) {
    if (!zgloszenie) throw new AppError(404, "Nie znaleziono zgloszenia awarii");
    return zgloszenie;
}

function operacja(autor, fn) {
    return transakcja(async klient => {
        const pracownik = await znajdzAutora(klient, autor);
        if (!pracownik?.aktywny) throw new AppError(403, "Brak wymaganych uprawnien");
        const rola = pracownik.rola;
        const calySzpital = maUprawnienie(rola, "awarie:monitoruj");
        const oddzial = maUprawnienie(rola, "awarie:zglos") || maUprawnienie(rola, "awarie:sledz")
            ? String(pracownik.oddzial_id) : null;
        // Zglaszajacy zachowuje dostep do swoich zgloszen, nawet po zmianie roli.
        return fn(klient, rola, [calySzpital, oddzial, autor]);
    });
}

export function listaZgloszen(autor, status) {
    return operacja(autor, (klient, rola, dostep) => repo.pobierzZgloszenia(klient, dostep, status));
}

export function pobierzZgloszenie(id, autor) {
    return operacja(autor, async (klient, rola, dostep) =>
        sprawdzZgloszenie(await repo.znajdzZgloszenie(klient, id, dostep)));
}

export function utworzZgloszenie(dane, autor) {
    return operacja(autor, async (klient, rola, dostep) => {
        if (!maUprawnienie(rola, "awarie:zglos")) throw new AppError(403, "Brak wymaganych uprawnien");
        const id = await repo.dodajZgloszenie(klient, dane, autor);
        await zapiszAudyt(klient, "DODANIE_ZGLOSZENIA_AWARII", { zgloszenie_id: id }, autor);
        return repo.znajdzZgloszenie(klient, id, dostep);
    });
}

export function zmienStatusZgloszenia(id, status, autor) {
    return operacja(autor, async (klient, rola, dostep) => {
        if (!maUprawnienie(rola, "awarie:aktualizuj")) throw new AppError(403, "Brak wymaganych uprawnien");
        const zgloszenie = sprawdzZgloszenie(await repo.znajdzZgloszenie(klient, id, dostep));
        if (zgloszenie.status === status) return zgloszenie;
        if (!await repo.ustawStatus(klient, id, zgloszenie.status, status))
            throw new AppError(409, "Status zgloszenia zostal zmieniony");
        await zapiszAudyt(klient, "STATUS_ZGLOSZENIA_AWARII", { zgloszenie_id: id, poprzedni: zgloszenie.status, status }, autor);
        return repo.znajdzZgloszenie(klient, id, dostep);
    });
}
