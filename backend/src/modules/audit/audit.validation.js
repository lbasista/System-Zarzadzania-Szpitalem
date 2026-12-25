import { AppError } from "../../utils/errors.js";

function blad(pole) {
    return new AppError(400, "Nieprawidlowe pole: " + pole);
}

function identyfikator(v, pole) {
    if (typeof v !== "string" || !/^[1-9][0-9]{0,18}$/.test(v) || BigInt(v) > 9223372036854775807n)
        throw blad(pole);
    return v;
}

function data(v, pole) {
    if (v === undefined) return null;
    if (typeof v !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v) || v.startsWith("0000"))
        throw blad(pole);
    const d = new Date(v + "T00:00:00.000Z");
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw blad(pole);
    return v;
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
        const q = req.query;
        if (Object.keys(q).some(p => !["pracownik_id", "akcja", "data_od", "data_do", "przed_id", "limit"].includes(p)))
            throw blad("filtr");
        const akcja = q.akcja === undefined ? null : q.akcja;
        if (akcja !== null && (typeof akcja !== "string" || !/^[A-Z0-9_]{1,100}$/.test(akcja))) throw blad("akcja");
        const limit = q.limit === undefined ? 50 : typeof q.limit === "string" && /^[0-9]{1,3}$/.test(q.limit) ? Number(q.limit) : 0;
        if (limit < 1 || limit > 100) throw blad("limit");
        const od = data(q.data_od, "data_od"), doDnia = data(q.data_do, "data_do");
        if (od && doDnia && od > doDnia) throw blad("data_do");
        req.filtr = {
            pracownik_id: q.pracownik_id === undefined ? null : identyfikator(q.pracownik_id, "pracownik_id"),
            akcja, data_od: od, data_do: doDnia,
            przed_id: q.przed_id === undefined ? null : identyfikator(q.przed_id, "przed_id"), limit,
        };
    } catch (err) {
        return next(err);
    }
    return next();
}
