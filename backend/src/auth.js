export function wymagajRoli(dozwoloneRole) {
    return (req, res, next) => {
        const rolaUzytkownika = req.uzytkownik.rola;
        if (!dozwoloneRole.includes(rolaUzytkownika))
            return res.status(403).json({ blad: "Brak wymaganych uprawnien" });

        next();
    };
}
