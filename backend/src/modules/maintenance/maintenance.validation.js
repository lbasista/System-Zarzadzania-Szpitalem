import { AppError } from "../../utils/errors.js";

export const STATUSY = Object.freeze(["Zgloszona", "W realizacji", "Zakonczona"]);

function blad(pole) {
    return new AppError(400, "Nieprawidlowe pole: " + pole);
}

function obiekt(body, pola) {
    return body && typeof body === "object" && !Array.isArray(body) &&
        Object.keys(body).length === pola.length && pola.every(p => Object.hasOwn(body, p));
}

export function walidujId(req, res, next) {
    const id = req.params.id;
    if (typeof id !== "string" || !/^[1-9][0-9]{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n)
        return next(blad("id"));
    return next();
}

export function walidujListe(req, res, next) {
    const { status } = req.query;
    if (Object.keys(req.query).some(p => p !== "status") || (status !== undefined && !STATUSY.includes(status)))
        return next(blad("status"));
    req.filtr = status ?? null;
    return next();
}

export function walidujNowe(req, res, next) {
    const body = req.body;
    if (!obiekt(body, ["opis", "lokalizacja"])) return next(blad("zgloszenie"));
    const dane = {};
    for (const [pole, limit] of [["opis", 2000], ["lokalizacja", 200]]) {
        const tekst = body[pole];
        if (typeof tekst !== "string" || !tekst.trim() || tekst.includes("\0") || tekst.trim().length > limit)
            return next(blad(pole));
        dane[pole] = tekst.trim();
    }
    req.daneZgloszenia = dane;
    return next();
}

export function walidujStatus(req, res, next) {
    if (!obiekt(req.body, ["status"]) || !STATUSY.includes(req.body.status))
        return next(blad("status"));
    req.daneZgloszenia = req.body.status;
    return next();
}
