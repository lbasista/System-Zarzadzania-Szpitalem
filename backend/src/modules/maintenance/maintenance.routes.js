import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujListe, walidujNowe, walidujStatus } from "./maintenance.validation.js";
import { lista, szczegoly, dodaj, status } from "./maintenance.controller.js";

const router = Router();
router.use(wymagajLogowania);

router.get("/", walidujListe, lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", wymagajUprawnienia("awarie:zglos"), walidujNowe, dodaj);
router.patch("/:id/status", wymagajUprawnienia("awarie:aktualizuj"), walidujId, walidujStatus, status);

export default router;
