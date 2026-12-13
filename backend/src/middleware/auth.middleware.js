import { weryfikujToken } from "../utils/jwt.js";
import { odnowSesje } from "../modules/auth/auth.repository.js";

export async function wymagajLogowania(req, res, next) {
    const naglowek = req.headers["authorization"];
    if (!naglowek)
        return res.status(401).json({ blad: "Brak tokenu autoryzacyjnego" });

    const dopasowanie = /^Bearer +([^\s,]+)$/i.exec(naglowek);
    if (!dopasowanie)
        return res.status(401).json({ blad: "Nieprawidlowy naglowek autoryzacji" });

    let dane;
    try {
        dane = weryfikujToken(dopasowanie[1]);
    } catch (err) {
        return res.status(401).json({ blad: "Token nieprawidlowy lub wygasl" });
    }

    if (!dane || typeof dane.sid !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(dane.sid) ||
        !["string", "number"].includes(typeof dane.id) || !/^[1-9][0-9]*$/.test(String(dane.id)))
        return res.status(401).json({ blad: "Token nieprawidlowy lub wygasl" });

    try {
        const pracownik = await odnowSesje(dane.sid, dane.id);
        if (!pracownik)
            return res.status(401).json({ blad: "Sesja wygasla lub zostala uniewazniona" });

        req.uzytkownik = pracownik;
        req.idSesji = dane.sid;
    } catch (err) {
        return next(err);
    }
    return next();
}
