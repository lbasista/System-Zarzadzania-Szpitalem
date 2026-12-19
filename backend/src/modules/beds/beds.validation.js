import { AppError } from "../../utils/errors.js";

const statusy = ["Wolne", "Zajete", "Do_Dezynfekcji", "Wylaczone"];
const statusyEdycji = statusy.filter(s => s !== "Zajete");

function poprawneId(id) {
    return typeof id === "string" && /^[1-9][0-9]{0,18}$/.test(id) &&
        BigInt(id) <= 9223372036854775807n;
}

function blad(pole) {
    throw new AppError(400, "Nieprawidlowe pole: " + pole);
}

function obiekt(body, pola) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== pola.length || pola.some(p => !Object.hasOwn(body, p)))
        throw new AppError(400, "Nieprawidlowe dane lozka");
}

function numer(wartosc) {
    if (typeof wartosc !== "string" || !wartosc.trim() ||
        wartosc.includes("\0") || wartosc.trim().length > 100)
        blad("numer");
    return wartosc.trim();
}

function walidacja(fn) {
    return (req, res, next) => {
        try {
            req.daneLozka = fn(req.body);
        } catch (err) {
            return next(err);
        }
        return next();
    };
}

export function walidujId(req, res, next) {
    if (!poprawneId(req.params.id))
        return next(new AppError(400, "Nieprawidlowe ID lozka"));
    return next();
}

export function walidujFiltr(req, res, next) {
    const query = req.query;
    try {
        for (const p of Object.keys(query)) {
            const v = query[p];
            if (["oddzial_id", "sala_id"].includes(p) && poprawneId(v)) continue;
            if (p === "status" && statusy.includes(v)) continue;
            if (p === "dostepne" && ["true", "false"].includes(v)) continue;
            if (p === "dezynfekcja_zakonczona" && ["true", "false"].includes(v)) continue;
            blad(p);
        }
        req.filtrLozek = {
            oddzial_id: query.oddzial_id ?? null,
            sala_id: query.sala_id ?? null,
            status: query.status ?? null,
            dostepne: query.dostepne === undefined ? null : query.dostepne === "true",
            dezynfekcja_zakonczona: query.dezynfekcja_zakonczona === undefined ? null : query.dezynfekcja_zakonczona === "true",
        };
    } catch (err) {
        return next(err);
    }
    return next();
}

export const walidujNowe = walidacja(body => {
    obiekt(body, ["numer", "sala_id"]);
    const id = typeof body.sala_id === "number" && Number.isSafeInteger(body.sala_id)
        ? String(body.sala_id) : body.sala_id;
    if (!poprawneId(id)) blad("sala_id");
    return { numer: numer(body.numer), sala_id: id };
});

export const walidujEdycje = walidacja(body => {
    obiekt(body, ["numer"]);
    return { numer: numer(body.numer) };
});

export const walidujStatus = walidacja(body => {
    obiekt(body, ["status"]);
    if (!statusyEdycji.includes(body.status)) blad("status");
    return { status: body.status };
});

export const walidujDezynfekcje = walidacja(body => {
    obiekt(body, ["dezynfekcja_zakonczona"]);
    if (body.dezynfekcja_zakonczona !== true) blad("dezynfekcja_zakonczona");
    return { dezynfekcja_zakonczona: true };
});
