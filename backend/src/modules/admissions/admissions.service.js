import * as repo from "./admissions.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { czyAktywnyPobyt, ustawStatus } from "../beds/beds.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

async function operacja(autor, uprawnienie, fn) {
    try {
        return await transakcja(async klient => {
            const pracownik = await znajdzAutora(klient, autor);
            if (!pracownik?.aktywny || !pracownik.oddzial_id ||
                (uprawnienie ? !maUprawnienie(pracownik.rola, uprawnienie) :
                    !maUprawnienie(pracownik.rola, "karty:edytuj") && !maUprawnienie(pracownik.rola, "lozka:przypisz")))
                throw new AppError(403, "Brak wymaganych uprawnien");
            return fn(klient, String(pracownik.oddzial_id));
        });
    } catch (err) {
        if (err.code === "23505" && ["uq_karta_aktywne_lozko", "uq_karta_aktywny_pacjent"].includes(err.constraint))
            throw new AppError(409, "Pacjent lub lozko ma juz aktywny pobyt");
        throw err;
    }
}

function sprawdzPobyt(pobyt) {
    if (!pobyt) throw new AppError(404, "Nie znaleziono karty pobytu");
    return pobyt;
}

async function aktywnyPobyt(klient, id, oddzial) {
    const pobyt = sprawdzPobyt(await repo.zablokujPobyt(klient, id, oddzial));
    if (pobyt.data_wypisu !== null) throw new AppError(409, "Pobyt jest zakonczony");
    return pobyt;
}

async function sprawdzDostepnosc(klient, lozko) {
    if (!lozko) throw new AppError(404, "Nie znaleziono lozka");
    if (lozko.przyjecia_wstrzymane || lozko.wylaczona_z_uzytku ||
        lozko.status !== "Wolne" || await czyAktywnyPobyt(klient, lozko.id))
        throw new AppError(409, "Lozko nie jest dostepne");
}

export function listaPobytow(autor, aktywne) {
    return operacja(autor, null, async (klient, oddzial) => {
        const pobyty = await repo.pobierzPobyty(klient, oddzial, aktywne);
        await zapiszAudyt(klient, "LISTA_POBYTOW", { karty_id: pobyty.map(p => p.id) }, autor);
        return pobyty;
    });
}

export function pobierzPobyt(id, autor) {
    return operacja(autor, null, async (klient, oddzial) => {
        const pobyt = sprawdzPobyt(await repo.znajdzPobyt(klient, id, oddzial));
        await zapiszAudyt(klient, "ODCZYT_POBYTU", { karta_id: id }, autor);
        return pobyt;
    });
}

export async function przyjmijPacjenta(dane, autor) {
    const wynik = await operacja(autor, "przyjecia:kwalifikuj", async (klient, oddzial) => {
        if (!await repo.zablokujPacjenta(klient, dane.pacjent_id))
            throw new AppError(404, "Nie znaleziono pacjenta");
        if (await repo.czyAktywnyPobytPacjenta(klient, dane.pacjent_id))
            throw new AppError(409, "Pacjent ma juz aktywny pobyt");
        const [lozko] = await repo.zablokujLozka(klient, [dane.lozko_id]);
        if (!lozko || String(lozko.oddzial_id) !== oddzial)
            throw new AppError(404, "Nie znaleziono lozka w oddziale");
        try {
            await sprawdzDostepnosc(klient, lozko);
        } catch (err) {
            if (err.status !== 409) throw err;
            // Zapis odmowy musi zostac zatwierdzony mimo odpowiedzi HTTP 409.
            await zapiszAudyt(klient, "ODRZUCENIE_PRZYJECIA", { oddzial_id: oddzial, pacjent_id: dane.pacjent_id }, autor);
            return { odrzucono: true };
        }

        const id = await repo.dodajPobyt(klient, dane, autor);
        await ustawStatus(klient, dane.lozko_id, "Zajete", false);
        await zapiszAudyt(klient, "PRZYJECIE_PACJENTA", { karta_id: id, lozko_id: dane.lozko_id }, autor);
        return repo.znajdzPobyt(klient, id);
    });
    if (wynik.odrzucono) throw new AppError(409, "Lozko nie jest dostepne");
    return wynik;
}

export function aktualizujStanZdrowia(id, stan, autor) {
    return operacja(autor, "karty:edytuj", async (klient, oddzial) => {
        await aktywnyPobyt(klient, id, oddzial);
        await repo.zmienStanZdrowia(klient, id, stan);
        await zapiszAudyt(klient, "ZMIANA_STANU_ZDROWIA", { karta_id: id }, autor);
        return repo.znajdzPobyt(klient, id);
    });
}

export function przeniesPacjenta(id, lozkoId, autor) {
    return operacja(autor, "karty:edytuj", async (klient, oddzial) => {
        const pobyt = await aktywnyPobyt(klient, id, oddzial);
        if (pobyt.wypis_oczekuje) throw new AppError(409, "Pobyt oczekuje na zatwierdzenie wypisu");
        if (String(pobyt.lozko_id) === lozkoId) throw new AppError(409, "Pacjent jest juz na tym lozku");
        const lozka = await repo.zablokujLozka(klient, [pobyt.lozko_id, lozkoId]);
        const docelowe = lozka.find(l => String(l.id) === lozkoId);
        await sprawdzDostepnosc(klient, docelowe);

        await repo.przeniesPobyt(klient, id, lozkoId);
        await ustawStatus(klient, pobyt.lozko_id, "Do_Dezynfekcji", false);
        await ustawStatus(klient, lozkoId, "Zajete", false);
        await zapiszAudyt(klient, "PRZENIESIENIE_PACJENTA", {
            karta_id: id, poprzednie_lozko_id: pobyt.lozko_id, lozko_id: lozkoId,
        }, autor);
        return repo.znajdzPobyt(klient, id);
    });
}

export function wystawWypis(id, autor) {
    return operacja(autor, "wypisy:wystaw", async (klient, oddzial) => {
        const pobyt = await aktywnyPobyt(klient, id, oddzial);
        if (pobyt.wypis_oczekuje) throw new AppError(409, "Wypis juz oczekuje na zatwierdzenie");
        await repo.zlecWypis(klient, id);
        await zapiszAudyt(klient, "WYSTAWIENIE_WYPISU", { karta_id: id }, autor);
        return repo.znajdzPobyt(klient, id);
    });
}

export function zatwierdzWypis(id, zatwierdzony, autor) {
    return operacja(autor, "wypisy:akceptuj", async (klient, oddzial) => {
        const pobyt = await aktywnyPobyt(klient, id, oddzial);
        if (!pobyt.wypis_oczekuje) throw new AppError(409, "Brak wypisu do zatwierdzenia");
        if (zatwierdzony) {
            await repo.zablokujLozka(klient, [pobyt.lozko_id]);
            await ustawStatus(klient, pobyt.lozko_id, "Do_Dezynfekcji", false);
        }
        await repo.rozpatrzWypis(klient, id, zatwierdzony);
        await zapiszAudyt(klient, zatwierdzony ? "ZATWIERDZENIE_WYPISU" : "COFNIECIE_WYPISU", {
            karta_id: id,
        }, autor);
        return repo.znajdzPobyt(klient, id);
    });
}
