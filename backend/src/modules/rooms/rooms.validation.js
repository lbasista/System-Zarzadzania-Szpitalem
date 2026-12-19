import { AppError } from "../../utils/errors.js";

function poprawneId(id) {
    return typeof id === "string" && /^[1-9][0-9]{0,18}$/.test(id) &&
        BigInt(id) <= 9223372036854775807n;
}

function blad(pole) {
    throw new AppError(400, "Nieprawidlowe pole: " + pole);
}

function tekst(wartosc, pole) {
    if (typeof wartosc !== "string" || !wartosc.trim() ||
        wartosc.includes("\0") || wartosc.trim().length > 100)
        blad(pole);
    return wartosc.trim();
}

function obiekt(body, pola) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        !Object.keys(body).length || Object.keys(body).some(p => !pola.includes(p)))
        throw new AppError(400, "Nieprawidlowe dane sali");
}

function dane(body, nowa) {
    const pola = ["numer", "typ_sali"];
    obiekt(body, nowa ? [...pola, "oddzial_id"] : pola);
    if (nowa && [...pola, "oddzial_id"].some(p => !Object.hasOwn(body, p)))
        throw new AppError(400, "Brak wymaganych danych sali");

    const wynik = {};
    for (const p of pola) {
        if (Object.hasOwn(body, p)) wynik[p] = tekst(body[p], p);
    }
    if (nowa) {
        const id = typeof body.oddzial_id === "number" && Number.isSafeInteger(body.oddzial_id)
            ? String(body.oddzial_id) : body.oddzial_id;
        if (!poprawneId(id)) blad("oddzial_id");
        wynik.oddzial_id = id;
    }
    return wynik;
}

function walidacja(fn) {
    return (req, res, next) => {
        try {
            req.daneSali = fn(req.body);
        } catch (err) {
            return next(err);
        }
        return next();
    };
}

export function walidujId(req, res, next) {
    if (!poprawneId(req.params.id))
        return next(new AppError(400, "Nieprawidlowe ID sali"));
    return next();
}

export function walidujFiltr(req, res, next) {
    const query = req.query;
    if (Object.keys(query).some(p => p !== "oddzial_id") ||
        (Object.hasOwn(query, "oddzial_id") && !poprawneId(query.oddzial_id)))
        return next(new AppError(400, "Nieprawidlowy filtr oddzialu"));
    req.filtrOddzialu = query.oddzial_id ?? null;
    return next();
}

export const walidujNowa = walidacja(body => dane(body, true));
export const walidujEdycje = walidacja(body => dane(body, false));
export const walidujStatus = walidacja(body => {
    obiekt(body, ["wylaczona_z_uzytku"]);
    if (typeof body.wylaczona_z_uzytku !== "boolean") blad("wylaczona_z_uzytku");
    return { wylaczona_z_uzytku: body.wylaczona_z_uzytku };
});
