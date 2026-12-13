import { AppError } from "../../utils/errors.js";

export function walidujLogowanie(req, res, next) {
    const { email, haslo } = req.body ?? {};

    if (typeof email !== "string" || !email.trim() ||
        typeof haslo !== "string" || !haslo.trim())
        return next(new AppError(400, "Wymagany email i haslo"));

    return next();
}
