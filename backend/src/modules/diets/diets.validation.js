import { AppError } from "../../utils/errors.js";

export function walidujRaport(req, res, next) {
    // Raport pokazuje aktualny stan, nie historyczne przypisania diet.
    if (Object.keys(req.query).length) return next(new AppError(400, "Raport dotyczy aktualnego dnia"));
    return next();
}
