import { Router } from "express";
import bcrypt from "bcrypt";
import { znajdzPracownikaPoEmailu } from "./auth.repository.js";
import { generujToken } from "../../utils/jwt.js";

const router = Router();

router.post("/login", async (req, res) => {
    const { email, haslo } = req.body;

    try {
        const pracownik = await znajdzPracownikaPoEmailu(email);

        //brak pracownika lub zablokowany
        if (!pracownik || !pracownik.aktywny)
            return res
                .status(401)
                .json({ blad: "Nieprawidlowy email lub haslo" });

        const czyHasloPoprawne = await bcrypt.compare(
            haslo,
            pracownik.haslo_hash,
        );

        if (!czyHasloPoprawne)
            return res
                .status(401)
                .json({ blad: "Nieprawidlowy email lub haslo" });

        //Wszystko się zgadza
        const token = generujToken(pracownik);
        res.json({ token, rola: pracownik.rola });
    } catch (err) {
        res.status(500).json({ blad: "Blad serwera podczas logowania" });
    }
});

export default router;
