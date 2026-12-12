import { Router } from "express";
import { zalogujPracownika } from "./auth.service.js";

const router = Router();

router.post("/login", async (req, res) => {
    const { email, haslo } = req.body;

    try {
        const wynik = await zalogujPracownika(email, haslo);

        if (!wynik)
            return res
                .status(401)
                .json({ blad: "Nieprawidlowy email lub haslo" });

        res.json(wynik);
    } catch (err) {
        res.status(500).json({ blad: "Blad serwera podczas logowania" });
    }
});

export default router;
