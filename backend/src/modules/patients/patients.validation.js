import { AppError } from "../../utils/errors.js";

const pola = ["pesel", "imie", "nazwisko", "dieta"];

function blad(pole) {
    throw new AppError(400, "Nieprawidlowe pole: " + pole);
}

function poprawneId(id) {
    return typeof id === "string" && /^[1-9][0-9]{0,18}$/.test(id) &&
        BigInt(id) <= 9223372036854775807n;
}

function tekst(wartosc, pole, limit) {
    if (typeof wartosc !== "string" || !wartosc.trim() ||
        wartosc.includes("\0") || wartosc.trim().length > limit)
        blad(pole);
    return wartosc.trim();
}

function obiekt(body, dozwolone) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        !Object.keys(body).length || Object.keys(body).some(p => !dozwolone.includes(p)))
        throw new AppError(400, "Nieprawidlowe dane pacjenta");
}

export function poprawnyPesel(pesel) {
    if (typeof pesel !== "string" || !/^[0-9]{11}$/.test(pesel)) return false;
    const miesiac = Number(pesel.slice(2, 4));
    const kod = Math.floor(miesiac / 20) * 20;
    const stulecie = { 0: 1900, 20: 2000, 40: 2100, 60: 2200, 80: 1800 }[kod];
    if (!stulecie) return false;
    const rok = stulecie + Number(pesel.slice(0, 2));
    const m = miesiac - kod;
    const dzien = Number(pesel.slice(4, 6));
    const data = new Date(Date.UTC(rok, m - 1, dzien));
    if (data.getUTCFullYear() !== rok || data.getUTCMonth() !== m - 1 ||
        data.getUTCDate() !== dzien || data.getTime() > Date.now()) return false;
    const wagi = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
    const suma = wagi.reduce((s, w, i) => s + w * Number(pesel[i]), 0);
    return (10 - suma % 10) % 10 === Number(pesel[10]);
}

function dane(body, nowy) {
    obiekt(body, pola);
    if (nowy && ["pesel", "imie", "nazwisko"].some(p => !Object.hasOwn(body, p)))
        throw new AppError(400, "Brak wymaganych danych pacjenta");

    const wynik = {};
    for (const p of pola) {
        if (!Object.hasOwn(body, p)) continue;
        const v = body[p];
        if (p === "pesel") {
            if (!poprawnyPesel(v)) blad(p);
            wynik[p] = v;
        } else if (p === "dieta") wynik[p] = v === null ? null : tekst(v, p, 100);
        else wynik[p] = tekst(v, p, 100);
    }
    return wynik;
}

function liczba(v, pole, min, max, domyslna) {
    if (v === undefined) return domyslna;
    if (typeof v === "string" && /^[0-9]+$/.test(v)) v = Number(v);
    if (!Number.isSafeInteger(v) || v < min || v > max) blad(pole);
    return v;
}

function strona(dane) {
    return {
        limit: liczba(dane.limit, "limit", 1, 50, 25),
        offset: liczba(dane.offset, "offset", 0, 1000000, 0),
    };
}

function walidacja(fn) {
    return (req, res, next) => {
        try {
            req.danePacjenta = fn(req.body);
        } catch (err) {
            return next(err);
        }
        return next();
    };
}

export function walidujId(req, res, next) {
    if (!poprawneId(req.params.id))
        return next(new AppError(400, "Nieprawidlowe ID pacjenta"));
    return next();
}

export function walidujListe(req, res, next) {
    try {
        if (Object.keys(req.query).some(p => !["limit", "offset"].includes(p)))
            throw new AppError(400, "Nieprawidlowy filtr pacjentow");
        req.strona = strona(req.query);
    } catch (err) {
        return next(err);
    }
    return next();
}

export const walidujNowego = walidacja(body => dane(body, true));
export const walidujEdycje = walidacja(body => dane(body, false));
export const walidujWyszukiwanie = walidacja(body => {
    obiekt(body, ["pesel", "nazwisko", "limit", "offset"]);
    const maPesel = Object.hasOwn(body, "pesel"), maNazwisko = Object.hasOwn(body, "nazwisko");
    if (maPesel === maNazwisko)
        throw new AppError(400, "Wymagany PESEL albo nazwisko");
    // Odczyt takze rekordow demonstracyjnych.
    if (maPesel && (typeof body.pesel !== "string" || !/^[0-9]{11}$/.test(body.pesel))) blad("pesel");
    return {
        ...strona(body),
        pesel: maPesel ? body.pesel : null,
        nazwisko: maNazwisko ? tekst(body.nazwisko, "nazwisko", 100) : null,
    };
});
