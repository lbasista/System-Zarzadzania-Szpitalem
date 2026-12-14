import { AppError } from "../../utils/errors.js";

export function walidujId(req, res, next) {
    const id = req.params.id;
    if (typeof id !== "string" || !/^[1-9][0-9]{0,18}$/.test(id) ||
        BigInt(id) > 9223372036854775807n)
        return next(new AppError(400, "Nieprawidlowe ID oddzialu"));
    return next();
}

function walidujPole(req, pole) {
    const body = req.body;
    return body && typeof body === "object" && !Array.isArray(body) &&
        Object.keys(body).length === 1 && Object.hasOwn(body, pole);
}

export function walidujNazwe(req, res, next) {
    if (!walidujPole(req, "nazwa") || typeof req.body.nazwa !== "string" ||
        !req.body.nazwa.trim() || req.body.nazwa.includes("\0"))
        return next(new AppError(400, "Wymagana poprawna nazwa oddzialu"));
    req.daneOddzialu = { nazwa: req.body.nazwa.trim() };
    return next();
}

export function walidujStatus(req, res, next) {
    if (!walidujPole(req, "przyjecia_wstrzymane") ||
        typeof req.body.przyjecia_wstrzymane !== "boolean")
        return next(new AppError(400, "Wymagany status przyjec typu boolean"));
    req.daneOddzialu = { przyjecia_wstrzymane: req.body.przyjecia_wstrzymane };
    return next();
}
