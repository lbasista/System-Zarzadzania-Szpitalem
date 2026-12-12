import bcrypt from "bcrypt";
import { znajdzPracownikaPoEmailu } from "./auth.repository.js";
import { generujToken } from "../../utils/jwt.js";

export async function zalogujPracownika(email, haslo) {
    const pracownik = await znajdzPracownikaPoEmailu(email);

    //brak pracownika lub zablokowany
    if (!pracownik || !pracownik.aktywny)
        return null;

    const czyHasloPoprawne = await bcrypt.compare(
        haslo,
        pracownik.haslo_hash,
    );

    if (!czyHasloPoprawne)
        return null;

    //Wszystko się zgadza
    const token = generujToken(pracownik);
    return { token, rola: pracownik.rola };
}
