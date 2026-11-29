import jwt from "jsonwebtoken";

export function generujToken(pracownik) {
    const dane = {
        id: pracownik.id,
        rola: pracownik.rola,
    };
    //Token ważny 10 minut
    return jwt.sign(dane, process.env.JWT_SECRET, { expiresIn: "10m" });
}

export function wymagajLogowania(req, res, next) {
    const naglowek = req.headers["authorization"];

    if (!naglowek)
        return res.status(401).json({ blad: "Brak tokenu autoryzacyjnego" });

    const token = naglowek.split(" ")[1];

    try {
        const zdekodowane = jwt.verify(token, process.env.JWT_SECRET);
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
