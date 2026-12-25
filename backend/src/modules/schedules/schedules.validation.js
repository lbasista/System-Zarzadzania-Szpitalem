import { AppError } from "../../utils/errors.js";

function blad(pole) {
    throw new AppError(400, "Nieprawidlowe pole: " + pole);
}

function identyfikator(v, pole) {
    if (typeof v === "number" && Number.isSafeInteger(v)) v = String(v);
    if (typeof v !== "string" || !/^[1-9][0-9]{0,18}$/.test(v) || BigInt(v) > 9223372036854775807n)
        blad(pole);
    return v;
}

function data(v, pole) {
    // Lokalny czas szpitala, dokladnosc do minuty.
    if (typeof v !== "string" || !/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:00)?$/.test(v))
        blad(pole);
    const wartosc = v.slice(0, 16);
    const czas = new Date(wartosc + ":00Z");
    if (!Number.isFinite(czas.getTime()) || czas.toISOString().slice(0, 16) !== wartosc) blad(pole);
    return wartosc + ":00";
}

function sprawdzPrzedzial(od, doDaty) {
    if (od !== null && doDaty !== null && od >= doDaty)
        throw new AppError(400, "Data konca musi byc pozniejsza od daty poczatku");
}

function dane(body, nowy) {
    const pola = nowy ? ["pracownik_id", "data_od", "data_do"] : ["data_od", "data_do"];
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== pola.length || pola.some(p => !Object.hasOwn(body, p)))
        throw new AppError(400, "Nieprawidlowe dane dyzuru");
    const wynik = { data_od: data(body.data_od, "data_od"), data_do: data(body.data_do, "data_do") };
    sprawdzPrzedzial(wynik.data_od, wynik.data_do);
    if (nowy) wynik.pracownik_id = identyfikator(body.pracownik_id, "pracownik_id");
    return wynik;
}

function walidacja(nowy) {
    return (req, res, next) => {
        try {
            req.daneDyzuru = dane(req.body, nowy);
        } catch (err) {
            return next(err);
        }
        return next();
    };
}

export function walidujId(req, res, next) {
    try {
        identyfikator(req.params.id, "id");
    } catch (err) {
        return next(err);
    }
    return next();
}

export function walidujListe(req, res, next) {
    try {
        const { pracownik_id, data_od, data_do } = req.query;
        if (Object.keys(req.query).some(p => !["pracownik_id", "data_od", "data_do"].includes(p)))
            throw new AppError(400, "Nieprawidlowy filtr dyzurow");
        req.filtr = {
            pracownik_id: pracownik_id === undefined ? null : identyfikator(pracownik_id, "pracownik_id"),
            data_od: data_od === undefined ? null : data(data_od, "data_od"),
            data_do: data_do === undefined ? null : data(data_do, "data_do"),
        };
        sprawdzPrzedzial(req.filtr.data_od, req.filtr.data_do);
    } catch (err) {
        return next(err);
    }
    return next();
}

export const walidujNowy = walidacja(true);
export const walidujEdycje = walidacja(false);
