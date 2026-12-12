import { weryfikujToken } from "../utils/jwt.js";

export function wymagajLogowania(req, res, next) {
    const naglowek = req.headers["authorization"];

    if (!naglowek)
        return res.status(401).json({ blad: "Brak tokenu autoryzacyjnego" });

    const dopasowanie = /^Bearer +([^\s,]+)$/i.exec(naglowek);

    if (!dopasowanie)
        return res.status(401).json({ blad: "Nieprawidlowy naglowek autoryzacji" });

    const token = dopasowanie[1];

    try {
        const zdekodowane = weryfikujToken(token);
        req.uzytkownik = zdekodowane;

        next();
    } catch (err) {
        //Błędny token
        return res.status(401).json({ blad: "Token nieprawidlowy lub wygasl" });
    }
}
