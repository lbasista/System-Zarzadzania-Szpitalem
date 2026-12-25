import { AppError } from "../../utils/errors.js";

export function walidujId(req, res, next) {
    const id = req.params.id;
    if (typeof id !== "string" || !/^[1-9][0-9]{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n)
        return next(new AppError(400, "Nieprawidlowe ID alertu"));
    return next();
}
