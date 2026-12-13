import { AppError } from "../../utils/errors.js";

export function walidujLogowanie(req, res, next) {
    const { email, login, haslo } = req.body ?? {};
    const identyfikator = email ?? login;

    if ((email !== undefined && login !== undefined) ||
        typeof identyfikator !== "string" || !identyfikator.trim() ||
        typeof haslo !== "string" || !haslo.trim() ||
        Buffer.byteLength(haslo, "utf8") > 72)
        return next(new AppError(400, "Wymagany email lub login i haslo (maks. 72 bajty)"));

    req.daneLogowania = { identyfikator: identyfikator.trim(), haslo };
    return next();
}
