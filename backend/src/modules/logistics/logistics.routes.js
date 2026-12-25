import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujListe, walidujNowe, walidujStatus } from "./logistics.validation.js";
import { lista, szczegoly, dodaj, status } from "./logistics.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania);

router.get("/", walidujListe, lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", walidujNowe, dodaj);
router.patch("/:id/status", wymagajUprawnienia("transport:realizuj"), walidujId, walidujStatus, status);

export default router;
