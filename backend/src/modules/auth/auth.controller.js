import { zalogujPracownika } from "./auth.service.js";
import { AppError } from "../../utils/errors.js";

export async function zaloguj(req, res, next) {
    try {
        const { email, haslo } = req.body;
        const wynik = await zalogujPracownika(email, haslo);

        if (!wynik)
            return next(new AppError(401, "Nieprawidlowy email lub haslo"));

        return res.json(wynik);
    } catch (err) {
        return next(new AppError(500, "Blad serwera podczas logowania"));
    }
}
