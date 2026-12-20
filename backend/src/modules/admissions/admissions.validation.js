import { AppError } from "../../utils/errors.js";

function blad(pole) {
    throw new AppError(400, "Nieprawidlowe pole: " + pole);
}

function identyfikator(v, pole) {
    if (typeof v === "number" && Number.isSafeInteger(v)) v = String(v);
    if (typeof v !== "string" || !/^[1-9][0-9]{0,18}$/.test(v) || BigInt(v) > 9223372036854775807n)
        blad(pole);
    return v;
}

function stanZdrowia(v) {
    if (typeof v !== "string" || !v.trim() || v.includes("\0") || v.trim().length > 1000)
        blad("stan_zdrowia");
    return v.trim();
}

function obiekt(body, pola) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== pola.length || pola.some(p => !Object.hasOwn(body, p)))
        throw new AppError(400, "Nieprawidlowe dane pobytu");
}

function walidacja(fn) {
    return (req, res, next) => {
        try {
            req.danePobytu = fn(req.body);
        } catch (err) {
            return next(err);
        }
        return next();
    };
}

export function walidujId(req, res, next) {
    try {
        identyfikator(req.params.id, "id");
    } catch (err) {
        return next(err);
    }
    return next();
}

export function walidujListe(req, res, next) {
    if (Object.keys(req.query).some(p => p !== "aktywne") ||
        (req.query.aktywne !== undefined && !["true", "false"].includes(req.query.aktywne)))
        return next(new AppError(400, "Nieprawidlowy filtr pobytow"));
    req.aktywne = req.query.aktywne !== "false";
    return next();
}

export const walidujPrzyjecie = walidacja(body => {
    obiekt(body, ["pacjent_id", "lozko_id", "tryb_przyjecia", "stan_zdrowia"]);
    if (!["CITO", "SOR", "Skierowanie", "Planowy_Zabieg"].includes(body.tryb_przyjecia)) blad("tryb_przyjecia");
    return {
        pacjent_id: identyfikator(body.pacjent_id, "pacjent_id"),
        lozko_id: identyfikator(body.lozko_id, "lozko_id"),
        tryb_przyjecia: body.tryb_przyjecia,
        stan_zdrowia: stanZdrowia(body.stan_zdrowia),
    };
});

export const walidujStan = walidacja(body => {
    obiekt(body, ["stan_zdrowia"]);
    return stanZdrowia(body.stan_zdrowia);
});

export const walidujTransfer = walidacja(body => {
    obiekt(body, ["lozko_id"]);
    return identyfikator(body.lozko_id, "lozko_id");
});

export const walidujAkceptacje = walidacja(body => {
    obiekt(body, ["zatwierdzony"]);
    if (typeof body.zatwierdzony !== "boolean") blad("zatwierdzony");
    return body.zatwierdzony;
});
