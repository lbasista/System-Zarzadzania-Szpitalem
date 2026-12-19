import { Router } from "express";
import { ROLE } from "../../constants/roles.js";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajRoli, wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujListe, walidujWyszukiwanie, walidujNowego, walidujEdycje } from "./patients.validation.js";
import { lista, szukaj, szczegoly, dodaj, edytuj } from "./patients.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania);
router.use(wymagajRoli([ROLE.LEKARZ, ROLE.PIELEGNIARKA, ROLE.SANITARIUSZ]));

router.get("/", walidujListe, lista);
router.post("/search", walidujWyszukiwanie, szukaj);
router.get("/:id", walidujId, szczegoly);
router.post("/", wymagajUprawnienia("przyjecia:kwalifikuj"), walidujNowego, dodaj);
router.patch("/:id", wymagajUprawnienia("karty:edytuj"), walidujId, walidujEdycje, edytuj);

export default router;
