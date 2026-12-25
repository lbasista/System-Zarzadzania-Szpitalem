import * as repo from "./audit.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function operacja(autor, fn) {
    return transakcja(async klient => {
        const pracownik = await znajdzAutora(klient, autor);
        if (!pracownik?.aktywny || !maUprawnienie(pracownik.rola, "audyt:odczyt"))
            throw new AppError(403, "Brak wymaganych uprawnien");
        return fn(klient);
    });
}

export function listaWpisow(autor, filtr) {
    return operacja(autor, async klient => {
        const wpisy = await repo.pobierzWpisy(klient, filtr);
        await zapiszAudyt(klient, "LISTA_AUDYTU", { liczba: wpisy.length }, autor);
        return wpisy;
    });
}

export function pobierzWpis(id, autor) {
    return operacja(autor, async klient => {
        const wpis = await repo.znajdzWpis(klient, id);
        if (!wpis) throw new AppError(404, "Nie znaleziono wpisu audytowego");
        await zapiszAudyt(klient, "ODCZYT_AUDYTU", { wpis_id: id }, autor);
        return wpis;
    });
}
