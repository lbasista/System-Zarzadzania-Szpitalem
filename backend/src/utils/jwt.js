import jwt from "jsonwebtoken";

export function generujToken(pracownik) {
    const dane = {
        id: pracownik.id,
        rola: pracownik.rola,
    };
    //Token ważny 10 minut
    return jwt.sign(dane, process.env.JWT_SECRET, { expiresIn: "10m" });
}

export function weryfikujToken(token) {
    return jwt.verify(token, process.env.JWT_SECRET);
}
