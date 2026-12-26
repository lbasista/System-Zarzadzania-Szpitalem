import { AppError } from "../../utils/errors.js";

function blad(pole) {
    return new AppError(400, "Nieprawidlowe pole: " + pole);
}

function identyfikator(v) {
    if (typeof v === "number" && Number.isSafeInteger(v)) v = String(v);
    if (typeof v !== "string" || !/^[1-9][0-9]{0,18}$/.test(v) || BigInt(v) > 9223372036854775807n)
        throw blad("oddzial_id");
    return v;
}

export function walidujKoszt(req, res, next) {
    try {
        const d = req.body;
        const pola = ["oddzial_id", "kwota", "opis"];
        if (!d || typeof d !== "object" || Array.isArray(d) ||
            Object.keys(d).length !== pola.length || !pola.every(p => Object.hasOwn(d, p))) throw blad("koszt");
        const kwota = typeof d.kwota === "number" && Number.isFinite(d.kwota) ? String(d.kwota) : d.kwota;
        if (typeof kwota !== "string" || !/^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,2})?$/.test(kwota) || Number(kwota) <= 0)
            throw blad("kwota");
        if (typeof d.opis !== "string" || !d.opis.trim() || d.opis.includes("\0") || d.opis.trim().length > 500)
            throw blad("opis");
        req.daneKosztu = { oddzial_id: identyfikator(d.oddzial_id), kwota, opis: d.opis.trim() };
    } catch (err) {
        return next(err);
    }
    return next();
}
