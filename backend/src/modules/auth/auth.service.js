import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import { znajdzPracownikaPoIdentyfikatorze, utworzSesje } from "./auth.repository.js";
import { generujToken } from "../../utils/jwt.js";

export async function zalogujPracownika(identyfikator, haslo) {
    const pracownik = await znajdzPracownikaPoIdentyfikatorze(identyfikator);

    if (!pracownik || !pracownik.aktywny)
        return null;

    const czyHasloPoprawne = await bcrypt.compare(haslo, pracownik.haslo_hash);
    if (!czyHasloPoprawne)
        return null;

    const idSesji = randomUUID();
    const token = generujToken(pracownik, idSesji);
    if (!await utworzSesje(idSesji, pracownik))
        return null;

    return { token, rola: pracownik.rola };
}
