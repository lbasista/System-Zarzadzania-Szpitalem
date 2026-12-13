import jwt from "jsonwebtoken";

export function generujToken(pracownik, idSesji) {
    const dane = { id: pracownik.id, rola: pracownik.rola, sid: idSesji };
    return jwt.sign(dane, process.env.JWT_SECRET, { algorithm: "HS256", expiresIn: "12h" });
}

export function weryfikujToken(token) {
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
}
