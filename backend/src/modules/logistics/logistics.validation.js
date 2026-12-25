import { AppError } from "../../utils/errors.js";

export const TYPY = Object.freeze(["Transport materialu", "Transport pacjenta", "Mycie pacjenta"]);
export const STATUSY = Object.freeze(["Zamowiony", "W_Drodze", "Zrealizowany"]);

function blad(pole) {
    throw new AppError(400, "Nieprawidlowe pole: " + pole);
}

function identyfikator(v, pole) {
    if (typeof v === "number" && Number.isSafeInteger(v)) v = String(v);
    if (typeof v !== "string" || !/^[1-9][0-9]{0,18}$/.test(v) || BigInt(v) > 9223372036854775807n)
        blad(pole);
    return v;
}

function obiekt(body, wymagane, opcjonalne = []) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        wymagane.some(p => !Object.hasOwn(body, p)) ||
        Object.keys(body).some(p => !wymagane.includes(p) && !opcjonalne.includes(p)))
        throw new AppError(400, "Nieprawidlowe dane zlecenia");
}

function walidacja(fn) {
    return (req, res, next) => {
        try {
            req.daneZlecenia = fn(req.body);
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
        const { status, karta_pobytu_id } = req.query;
        if (Object.keys(req.query).some(p => !["status", "karta_pobytu_id"].includes(p)))
            throw new AppError(400, "Nieprawidlowy filtr zlecen");
        if (status !== undefined && !STATUSY.includes(status)) blad("status");
        req.filtr = {
            status: status ?? null,
            karta_pobytu_id: karta_pobytu_id === undefined ? null : identyfikator(karta_pobytu_id, "karta_pobytu_id"),
        };
    } catch (err) {
        return next(err);
    }
    return next();
}

export const walidujNowe = walidacja(body => {
    obiekt(body, ["karta_pobytu_id", "sanitariusz_id", "typ", "priorytet_cito"], ["zlecenie_badania_id"]);
    if (!TYPY.includes(body.typ)) blad("typ");
    if (typeof body.priorytet_cito !== "boolean") blad("priorytet_cito");
    const badanie = body.zlecenie_badania_id == null ? null : identyfikator(body.zlecenie_badania_id, "zlecenie_badania_id");
    if (body.typ === "Transport materialu" && badanie === null) blad("zlecenie_badania_id");
    if (body.typ === "Mycie pacjenta" && badanie !== null) blad("zlecenie_badania_id");
    return {
        typ: body.typ,
        priorytet_cito: body.priorytet_cito,
        karta_pobytu_id: identyfikator(body.karta_pobytu_id, "karta_pobytu_id"),
        sanitariusz_id: identyfikator(body.sanitariusz_id, "sanitariusz_id"),
        zlecenie_badania_id: badanie,
    };
});

export const walidujStatus = walidacja(body => {
    obiekt(body, ["status"]);
    if (!STATUSY.includes(body.status)) blad("status");
    return body.status;
});
