import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujFiltr, walidujNowa, walidujEdycje, walidujStatus } from "./rooms.validation.js";
import { lista, szczegoly, dodaj, edytuj, zmienStatus } from "./rooms.controller.js";

const router = Router();
router.use(wymagajLogowania);

router.get("/", walidujFiltr, lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", wymagajUprawnienia("struktura:zarzadzaj"), walidujNowa, dodaj);
router.patch("/:id", wymagajUprawnienia("struktura:zarzadzaj"), walidujId, walidujEdycje, edytuj);
router.patch("/:id/status", wymagajUprawnienia("sale:wylacz"), walidujId, walidujStatus, zmienStatus);

export default router;
