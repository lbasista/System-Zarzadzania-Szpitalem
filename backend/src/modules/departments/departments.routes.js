import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujNazwe, walidujStatus } from "./departments.validation.js";
import { lista, szczegoly, dodaj, edytuj, zmienStatus } from "./departments.controller.js";

const router = Router();
router.use(wymagajLogowania);

router.get("/", lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", wymagajUprawnienia("struktura:zarzadzaj"), walidujNazwe, dodaj);
router.patch("/:id", wymagajUprawnienia("struktura:zarzadzaj"), walidujId, walidujNazwe, edytuj);
router.patch("/:id/admissions", wymagajUprawnienia("przyjecia:wstrzymaj"), walidujId, walidujStatus, zmienStatus);

export default router;
