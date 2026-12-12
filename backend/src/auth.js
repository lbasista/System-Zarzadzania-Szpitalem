import { weryfikujToken } from "./utils/jwt.js";

export function wymagajLogowania(req, res, next) {
    const naglowek = req.headers["authorization"];

    if (!naglowek)
        return res.status(401).json({ blad: "Brak tokenu autoryzacyjnego" });

    const token = naglowek.split(" ")[1];

    try {
        const zdekodowane = weryfikujToken(token);
        req.uzytkownik = zdekodowane;

        next();
    } catch (err) {
        //Błędny token
        return res.status(401).json({ blad: "Token nieprawidlowy lub wygasl" });
    }
}

export function wymagajRoli(dozwoloneRole) {
    return (req, res, next) => {
        const rolaUzytkownika = req.uzytkownik.rola;
        if (!dozwoloneRole.includes(rolaUzytkownika))
            return res.status(403).json({ blad: "Brak wymaganych uprawnien" });

        next();
    };
}
