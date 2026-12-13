import { AppError } from "../utils/errors.js";

export function obsluzBlad(err, req, res, next) {
    if (res.headersSent) return next(err);

    if (err instanceof AppError && err.status >= 400 && err.status < 500)
        return res.status(err.status).json({ blad: err.message });

    if (err instanceof AppError && err.status === 500)
        return res.status(500).json({ blad: err.message });

    if (err.type === "entity.parse.failed")
        return res.status(400).json({ blad: "Nieprawidlowe dane JSON" });

    if (err.type === "entity.too.large")
        return res.status(413).json({ blad: "Zbyt duze zadanie" });

    if (err.type === "charset.unsupported" || err.type === "encoding.unsupported")
        return res.status(415).json({ blad: "Nieobslugiwane kodowanie danych" });

    return res.status(500).json({ blad: "Blad serwera" });
}
