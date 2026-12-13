import { pobierzRole } from "../constants/roles.js";
import { maUprawnienie } from "../constants/permissions.js";
import { AppError } from "../utils/errors.js";

function wymagajDostepu(sprawdz) {
    return (req, res, next) => {
        if (!req.uzytkownik)
            return next(new AppError(401, "Brak tokenu autoryzacyjnego"));

        if (!sprawdz(req.uzytkownik.rola))
            return next(new AppError(403, "Brak wymaganych uprawnien"));

        return next();
    };
}

export function wymagajRoli(dozwoloneRole) {
    return wymagajDostepu(rola =>
        pobierzRole(rola).some(r => dozwoloneRole.includes(r)));
}

export function wymagajUprawnienia(uprawnienie) {
    return wymagajDostepu(rola => maUprawnienie(rola, uprawnienie));
}
