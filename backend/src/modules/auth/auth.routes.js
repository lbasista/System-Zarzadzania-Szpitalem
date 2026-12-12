import { Router } from "express";
import bcrypt from "bcrypt";
import { pool } from "../../config/database.js";
import { generujToken } from "../../utils/jwt.js";

const router = Router();

router.post("/login", async (req, res) => {
    const { email, haslo } = req.body;

    try {
        const wynik = await pool.query(
            "select id, email, haslo_hash, rola, aktywny FROM pracownik WHERE email = $1",
            [email],
        );
        const pracownik = wynik.rows[0];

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
