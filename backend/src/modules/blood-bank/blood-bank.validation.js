import { AppError } from "../../utils/errors.js";

const GRUPY = ["0+", "0-", "A+", "A-", "B+", "B-", "AB+", "AB-"];

export function walidujId(req, res, next) {
    const id = req.params.id;
    if (typeof id !== "string" || !/^[1-9][0-9]{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n)
        return next(new AppError(400, "Nieprawidlowe id"));
    return next();
}

export function walidujZamowienie(req, res, next) {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 2 || !Object.hasOwn(body, "grupa_krwi") || !Object.hasOwn(body, "ilosc"))
        return next(new AppError(400, "Wymagane pola: grupa_krwi, ilosc"));
    if (!GRUPY.includes(body.grupa_krwi))
        return next(new AppError(400, "Nieprawidlowa grupa krwi"));
    if (!Number.isInteger(body.ilosc) || body.ilosc < 1 || body.ilosc > 2147483647)
        return next(new AppError(400, "Ilosc musi byc dodatnia liczba calkowita"));
    req.daneZamowienia = { grupa_krwi: body.grupa_krwi, ilosc: body.ilosc };
    return next();
}
