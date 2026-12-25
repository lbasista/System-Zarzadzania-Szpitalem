import { Router } from "express";
import { ROLE } from "../../constants/roles.js";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajRoli, wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujListe, walidujNowy, walidujEdycje, walidujDecyzje } from "./medical-records.validation.js";
import { lista, szczegoly, dodaj, edytuj, realizuj, zatwierdz } from "./medical-records.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania, wymagajRoli([ROLE.LEKARZ, ROLE.PIELEGNIARKA]));

router.get("/", walidujListe, lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", walidujNowy, dodaj);
router.patch("/:id", walidujId, walidujEdycje, edytuj);
router.patch("/:id/complete", wymagajUprawnienia("zalecenia:realizuj"), walidujId, realizuj);
router.patch("/:id/approval", wymagajUprawnienia("recepty:akceptuj"), walidujId, walidujDecyzje, zatwierdz);

export default router;
