import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId } from "./notifications.validation.js";
import { lista, odczytaj } from "./notifications.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania);
router.get("/", lista);
router.patch("/critical-results/:id/read", wymagajUprawnienia("alerty:odbierz"), walidujId, odczytaj);

export default router;
