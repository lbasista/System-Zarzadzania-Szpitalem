import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujNowego, walidujEdycje, walidujStatus, walidujHaslo } from "./employees.validation.js";
import { lista, szczegoly, dodaj, edytuj, status, haslo } from "./employees.controller.js";

const router = Router();
router.use(wymagajLogowania, wymagajUprawnienia("konta:zarzadzaj"));

router.get("/", lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", walidujNowego, dodaj);
router.patch("/:id", walidujId, walidujEdycje, edytuj);
router.patch("/:id/status", walidujId, walidujStatus, status);
router.patch("/:id/password", walidujId, walidujHaslo, haslo);

export default router;
