import { Router } from "express";
import { ROLE } from "../../constants/roles.js";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajRoli, wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujListe, walidujZlecenie, walidujWynik } from "./examinations.validation.js";
import { lista, szczegoly, zlec, pobierzMaterial, wynik } from "./examinations.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania);
router.use(wymagajRoli([ROLE.LEKARZ, ROLE.PIELEGNIARKA]));

router.get("/", walidujListe, lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", wymagajUprawnienia("badania:zlec"), walidujZlecenie, zlec);
router.patch("/:id/sample", wymagajUprawnienia("probki:pobierz"), walidujId, pobierzMaterial);
router.patch("/:id/result", wymagajUprawnienia("badania:zlec"), walidujId, walidujWynik, wynik);

export default router;
