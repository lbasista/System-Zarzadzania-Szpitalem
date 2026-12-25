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

function termin(v) {
    // Lokalny czas szpitala, dokladnosc do minuty.
    if (typeof v !== "string" || !/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:00)?$/.test(v))
        blad("termin");
    const wartosc = v.slice(0, 16);
    const data = new Date(wartosc + ":00Z");
    if (!Number.isFinite(data.getTime()) || data.toISOString().slice(0, 16) !== wartosc) blad("termin");
    return wartosc + ":00";
}

function obiekt(body, pola) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== pola.length || pola.some(p => !Object.hasOwn(body, p)))
        throw new AppError(400, "Nieprawidlowe dane zabiegu");
}

function walidacja(fn) {
    return (req, res, next) => {
        try {
            req.daneZabiegu = fn(req.body);
        } catch (err) {
            return next(err);
        }
        return next();
    };
}

function dane(body, nowy) {
    const pola = ["nazwa_procedury", "termin", "wymaga_sali_r"];
    obiekt(body, nowy ? [...pola, "karta_pobytu_id"] : pola);
    if (typeof body.nazwa_procedury !== "string" || !body.nazwa_procedury.trim() ||
        body.nazwa_procedury.includes("\0") || body.nazwa_procedury.trim().length > 200)
        blad("nazwa_procedury");
    if (typeof body.wymaga_sali_r !== "boolean") blad("wymaga_sali_r");
    const wynik = {
        nazwa_procedury: body.nazwa_procedury.trim(),
        termin: termin(body.termin),
        wymaga_sali_r: body.wymaga_sali_r,
    };
    if (nowy) wynik.karta_pobytu_id = identyfikator(body.karta_pobytu_id, "karta_pobytu_id");
    return wynik;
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
        const { karta_pobytu_id, oczekujace } = req.query;
        if (Object.keys(req.query).some(p => !["karta_pobytu_id", "oczekujace"].includes(p)))
            throw new AppError(400, "Nieprawidlowy filtr zabiegow");
        if (oczekujace !== undefined && !["true", "false"].includes(oczekujace)) blad("oczekujace");
        req.filtr = {
            karta_pobytu_id: karta_pobytu_id === undefined ? null : identyfikator(karta_pobytu_id, "karta_pobytu_id"),
            oczekujace: oczekujace === "true",
        };
    } catch (err) {
        return next(err);
    }
    return next();
}

export const walidujZlecenie = walidacja(body => dane(body, true));
export const walidujEdycje = walidacja(body => dane(body, false));
export const walidujDecyzje = walidacja(body => {
    obiekt(body, ["zaakceptowana"]);
    if (typeof body.zaakceptowana !== "boolean") blad("zaakceptowana");
    return body.zaakceptowana;
});
