import { AppError } from "../../utils/errors.js";

export const UPRAWNIENIA_WPISOW = Object.freeze({
    Wpis_lekarski: "karty:edytuj",
    Epikryza: "wypisy:wystaw",
    Parametry_zyciowe: "parametry:rejestruj",
    Raport_pielegniarski: "raporty:pielegniarskie",
    Zalecenie: "karty:edytuj",
    Recepta: "recepty:wystaw",
    Skierowanie: "skierowania:wystaw",
});

function blad(pole) {
    throw new AppError(400, "Nieprawidlowe pole: " + pole);
}

function identyfikator(v, pole) {
    if (typeof v === "number" && Number.isSafeInteger(v)) v = String(v);
    if (typeof v !== "string" || !/^[1-9][0-9]{0,18}$/.test(v) || BigInt(v) > 9223372036854775807n)
        blad(pole);
    return v;
}

function typ(v) {
    if (typeof v !== "string" || !Object.hasOwn(UPRAWNIENIA_WPISOW, v)) blad("typ");
    return v;
}

function tresc(v) {
    if (typeof v !== "string" || !v.trim() || v.includes("\0") || v.trim().length > 10000) blad("tresc");
    return v.trim();
}

function obiekt(body, pola) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== pola.length || pola.some(p => !Object.hasOwn(body, p)))
        throw new AppError(400, "Nieprawidlowe dane wpisu");
}

function walidacja(fn) {
    return (req, res, next) => {
        try {
            req.daneWpisu = fn(req.body);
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
        if (Object.keys(req.query).some(p => !["karta_pobytu_id", "typ"].includes(p)))
            throw new AppError(400, "Nieprawidlowy filtr wpisow");
        req.filtr = {
            karta_pobytu_id: identyfikator(req.query.karta_pobytu_id, "karta_pobytu_id"),
            typ: req.query.typ === undefined ? null : typ(req.query.typ),
        };
    } catch (err) {
        return next(err);
    }
    return next();
}

export const walidujNowy = walidacja(body => {
    obiekt(body, ["karta_pobytu_id", "typ", "tresc"]);
    return { karta_pobytu_id: identyfikator(body.karta_pobytu_id, "karta_pobytu_id"), typ: typ(body.typ), tresc: tresc(body.tresc) };
});

export const walidujEdycje = walidacja(body => {
    obiekt(body, ["tresc"]);
    return tresc(body.tresc);
});

export const walidujDecyzje = walidacja(body => {
    obiekt(body, ["zatwierdzony"]);
    if (typeof body.zatwierdzony !== "boolean") blad("zatwierdzony");
    return body.zatwierdzony;
});
