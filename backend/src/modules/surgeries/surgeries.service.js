import * as repo from "./surgeries.repository.js";
import { zablokujPobyt } from "../admissions/admissions.repository.js";
import { transakcja, znajdzAutora } from "../rooms/rooms.repository.js";
import { zapiszAudyt } from "../patients/patients.repository.js";
import { maUprawnienie } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

function sprawdzZabieg(zabieg) {
    if (!zabieg) throw new AppError(404, "Nie znaleziono zabiegu");
    return zabieg;
}

function sprawdzPobyt(pobyt) {
    if (!pobyt) throw new AppError(404, "Nie znaleziono karty pobytu");
    if (pobyt.data_wypisu !== null) throw new AppError(409, "Pobyt jest zakonczony");
}

async function operacja(autor, uprawnienie, fn) {
    try {
        return await transakcja(async klient => {
            const pracownik = await znajdzAutora(klient, autor);
            if (!pracownik?.aktywny || !pracownik.oddzial_id ||
                (uprawnienie ? !maUprawnienie(pracownik.rola, uprawnienie) :
                    !maUprawnienie(pracownik.rola, "operacje:zlec") && !maUprawnienie(pracownik.rola, "probki:pobierz")))
                throw new AppError(403, "Brak wymaganych uprawnien");
            return fn(klient, String(pracownik.oddzial_id));
        });
    } catch (err) {
        if (err.code === "23505" && err.constraint === "uq_zabieg_termin")
            throw new AppError(409, "Termin bloku operacyjnego jest zajety");
        throw err;
    }
}

async function sprawdzTermin(klient, termin) {
    if (!await repo.czyPrzyszlyTermin(klient, termin)) throw new AppError(409, "Termin zabiegu musi byc przyszly");
}

async function wybierzOrdynatora(klient, oddzial) {
    const id = await repo.znajdzOrdynatora(klient, oddzial);
    if (!id) throw new AppError(409, "Brak aktywnego ordynatora oddzialu");
    return id;
}

async function zablokujZabieg(klient, id, oddzial) {
    const zabieg = sprawdzZabieg(await repo.znajdzZabieg(klient, id, oddzial));
    sprawdzPobyt(await zablokujPobyt(klient, zabieg.karta_pobytu_id, oddzial));
    return sprawdzZabieg(await repo.znajdzZabieg(klient, id, oddzial));
}

export function listaZabiegow(autor, filtr) {
    return operacja(autor, null, async (klient, oddzial) => {
        const zabiegi = await repo.pobierzZabiegi(klient, oddzial, filtr);
        await zapiszAudyt(klient, "LISTA_ZABIEGOW", { zabiegi_id: zabiegi.map(z => z.id) }, autor);
        return zabiegi;
    });
}

export function pobierzZabieg(id, autor) {
    return operacja(autor, null, async (klient, oddzial) => {
        const zabieg = sprawdzZabieg(await repo.znajdzZabieg(klient, id, oddzial));
        await zapiszAudyt(klient, "ODCZYT_ZABIEGU", { zabieg_id: id }, autor);
        return zabieg;
    });
}

export function zlecZabieg(dane, autor) {
    return operacja(autor, "operacje:zlec", async (klient, oddzial) => {
        sprawdzPobyt(await zablokujPobyt(klient, dane.karta_pobytu_id, oddzial));
        await sprawdzTermin(klient, dane.termin);
        const id = await repo.dodajZabieg(klient, dane, await wybierzOrdynatora(klient, oddzial));
        await zapiszAudyt(klient, "ZLECENIE_ZABIEGU", { zabieg_id: id }, autor);
        return repo.znajdzZabieg(klient, id, oddzial);
    });
}

export function aktualizujZabieg(id, dane, autor) {
    return operacja(autor, "operacje:zlec", async (klient, oddzial) => {
        const zabieg = await zablokujZabieg(klient, id, oddzial);
        await sprawdzTermin(klient, zabieg.termin);
        await sprawdzTermin(klient, dane.termin);
        await repo.edytujZabieg(klient, id, dane, await wybierzOrdynatora(klient, oddzial));
        await zapiszAudyt(klient, "EDYCJA_ZABIEGU", { zabieg_id: id }, autor);
        return repo.znajdzZabieg(klient, id, oddzial);
    });
}

export function decyzjaSaliR(id, zaakceptowana, autor) {
    return operacja(autor, "sala-r:akceptuj", async (klient, oddzial) => {
        const zabieg = await zablokujZabieg(klient, id, oddzial);
        await sprawdzTermin(klient, zabieg.termin);
        if (!zabieg.wymaga_sali_r || zabieg.sala_r_zaakceptowana || zabieg.sala_r_odrzucona)
            throw new AppError(409, "Brak oczekujacego wniosku o sale R");
        await repo.rozpatrzSaleR(klient, id, zaakceptowana, autor);
        await zapiszAudyt(klient, zaakceptowana ? "AKCEPTACJA_SALI_R" : "ODRZUCENIE_SALI_R", { zabieg_id: id }, autor);
        return repo.znajdzZabieg(klient, id, oddzial);
    });
}
