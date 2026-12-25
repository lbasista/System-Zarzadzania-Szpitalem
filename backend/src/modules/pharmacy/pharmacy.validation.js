import { AppError } from "../../utils/errors.js";

export function walidujId(req, res, next) {
    const id = req.params.id;
    if (typeof id !== "string" || !/^[1-9][0-9]{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n)
        return next(new AppError(400, "Nieprawidlowe id"));
    return next();
}

export function walidujIlosc(req, res, next) {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || !Object.hasOwn(body, "ilosc") ||
        !Number.isInteger(body.ilosc) || body.ilosc < 1 || body.ilosc > 2147483647)
        return next(new AppError(400, "Ilosc musi byc dodatnia liczba calkowita"));
    req.ilosc = body.ilosc;
    return next();
}
