import { zalogujPracownika } from "./auth.service.js";
import { usunSesje } from "./auth.repository.js";
import { pobierzUprawnienia } from "../../constants/permissions.js";
import { AppError } from "../../utils/errors.js";

export async function zaloguj(req, res, next) {
    try {
        const { identyfikator, haslo } = req.daneLogowania;
        const wynik = await zalogujPracownika(identyfikator, haslo);
        if (!wynik)
            return next(new AppError(401, "Nieprawidlowy email lub haslo"));
        return res.json(wynik);
    } catch (err) {
        return next(new AppError(500, "Blad serwera podczas logowania"));
    }
}

export function pobierzProfil(req, res) {
    return res.json({ ...req.uzytkownik, uprawnienia: pobierzUprawnienia(req.uzytkownik.rola) });
}

export async function wyloguj(req, res, next) {
    try {
        await usunSesje(req.idSesji, req.uzytkownik.id);
        return res.status(204).end();
    } catch (err) {
        return next(err);
    }
}
