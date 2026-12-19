import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujFiltr, walidujNowe, walidujEdycje, walidujStatus, walidujDezynfekcje } from "./beds.validation.js";
import { lista, szczegoly, dodaj, edytuj, zmienStatus, zakonczDezynfekcje } from "./beds.controller.js";

const router = Router();
router.use(wymagajLogowania);

router.get("/", walidujFiltr, lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", wymagajUprawnienia("lozka:zarzadzaj"), walidujNowe, dodaj);
router.patch("/:id", wymagajUprawnienia("lozka:zarzadzaj"), walidujId, walidujEdycje, edytuj);
router.patch("/:id/status", wymagajUprawnienia("lozka:status"), walidujId, walidujStatus, zmienStatus);
router.patch("/:id/disinfection", wymagajUprawnienia("dezynfekcja:wykonaj"), walidujId, walidujDezynfekcje, zakonczDezynfekcje);

export default router;
