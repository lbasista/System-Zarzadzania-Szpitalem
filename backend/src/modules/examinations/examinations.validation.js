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

function tekst(v, pole, limit) {
    if (typeof v !== "string" || !v.trim() || v.includes("\0") || v.trim().length > limit)
        blad(pole);
    return v.trim();
}

function obiekt(body, pola) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== pola.length || pola.some(p => !Object.hasOwn(body, p)))
        throw new AppError(400, "Nieprawidlowe dane badania");
}

function walidacja(fn) {
    return (req, res, next) => {
        try {
            req.daneBadania = fn(req.body);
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
    try {
        const { karta_pobytu_id, czy_krytyczny } = req.query;
        if (Object.keys(req.query).some(p => !["karta_pobytu_id", "czy_krytyczny"].includes(p)))
            throw new AppError(400, "Nieprawidlowy filtr badan");
        if (czy_krytyczny !== undefined && !["true", "false"].includes(czy_krytyczny))
            blad("czy_krytyczny");
        req.filtr = {
            karta_pobytu_id: karta_pobytu_id === undefined ? null : identyfikator(karta_pobytu_id, "karta_pobytu_id"),
            czy_krytyczny: czy_krytyczny === undefined ? null : czy_krytyczny === "true",
        };
    } catch (err) {
        return next(err);
    }
    return next();
}

export const walidujZlecenie = walidacja(body => {
    obiekt(body, ["karta_pobytu_id", "typ_badania"]);
    return {
        karta_pobytu_id: identyfikator(body.karta_pobytu_id, "karta_pobytu_id"),
        typ_badania: tekst(body.typ_badania, "typ_badania", 150),
    };
});

export const walidujWynik = walidacja(body => {
    obiekt(body, ["wynik", "czy_krytyczny"]);
    if (typeof body.czy_krytyczny !== "boolean") blad("czy_krytyczny");
    return { wynik: tekst(body.wynik, "wynik", 4000), czy_krytyczny: body.czy_krytyczny };
});
