import { ROLE } from "../../constants/roles.js";
import { AppError } from "../../utils/errors.js";

const pola = ["imie", "nazwisko", "email", "login", "rola", "nr_pwz", "oddzial_id"];

function blad(pole) {
    throw new AppError(400, "Nieprawidlowe pole: " + pole);
}

function tekst(wartosc, pole, limit) {
    if (typeof wartosc !== "string" || !wartosc.trim() ||
        wartosc.includes("\0") || wartosc.trim().length > limit)
        blad(pole);
    return wartosc.trim();
}

export function poprawneId(id) {
    return typeof id === "string" && /^[1-9][0-9]{0,18}$/.test(id) &&
        BigInt(id) <= 9223372036854775807n;
}

function haslo(wartosc) {
    if (typeof wartosc !== "string" || wartosc.trim().length === 0 ||
        [...wartosc].length < 8 || Buffer.byteLength(wartosc, "utf8") > 72 ||
        wartosc.includes("\0"))
        blad("haslo");
    return wartosc;
}

function obiekt(body, dozwolone) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        !Object.keys(body).length || Object.keys(body).some(p => !dozwolone.includes(p)))
        throw new AppError(400, "Nieprawidlowe dane pracownika");
}

function dane(body, nowy) {
    obiekt(body, nowy ? [...pola, "haslo"] : pola);
    if (nowy && ["imie", "nazwisko", "email", "login", "rola", "oddzial_id", "haslo"]
        .some(p => !Object.hasOwn(body, p)))
        throw new AppError(400, "Brak wymaganych danych pracownika");

    const wynik = {};
    for (const p of pola) {
        if (!Object.hasOwn(body, p)) continue;
        const v = body[p];
        switch (p) {
            case "email":
                wynik[p] = tekst(v, p, 254);
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(wynik[p])) blad(p);
                break;
            case "login":
                wynik[p] = tekst(v, p, 100);
                if (/[\s@]/.test(wynik[p])) blad(p);
                break;
            case "rola":
                if (!Object.values(ROLE).includes(v)) blad(p);
                wynik[p] = v;
                break;
            case "oddzial_id":
                if (!poprawneId(typeof v === "number" && Number.isSafeInteger(v) ? String(v) : v))
                    blad(p);
                wynik[p] = String(v);
                break;
            case "nr_pwz":
                wynik[p] = v === null ? null : tekst(v, p, 100);
                break;
            default:
                wynik[p] = tekst(v, p, 100);
        }
    }
    if (nowy) {
        wynik.haslo = haslo(body.haslo);
        wynik.nr_pwz ??= null;
        sprawdzPWZ(wynik);
    }
    return wynik;
}

export function sprawdzPWZ(pracownik) {
    if ([ROLE.LEKARZ, ROLE.ORDYNATOR].includes(pracownik.rola) &&
        !pracownik.nr_pwz)
        blad("nr_pwz");
}

function walidacja(fn) {
    return (req, res, next) => {
        try {
            req.danePracownika = fn(req.body);
        } catch (err) {
            return next(err);
        }
        return next();
    };
}

export function walidujId(req, res, next) {
    if (!poprawneId(req.params.id))
        return next(new AppError(400, "Nieprawidlowe ID pracownika"));
    return next();
}

export const walidujNowego = walidacja(body => dane(body, true));
export const walidujEdycje = walidacja(body => dane(body, false));
export const walidujStatus = walidacja(body => {
    obiekt(body, ["aktywny"]);
    if (typeof body.aktywny !== "boolean") blad("aktywny");
    return { aktywny: body.aktywny };
});
export const walidujHaslo = walidacja(body => {
    obiekt(body, ["haslo"]);
    return { haslo: haslo(body.haslo) };
});
