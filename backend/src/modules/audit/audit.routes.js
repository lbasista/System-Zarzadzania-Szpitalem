import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujListe } from "./audit.validation.js";
import { lista, szczegoly } from "./audit.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania, wymagajUprawnienia("audyt:odczyt"));
router.get("/", walidujListe, lista);
router.get("/:id", walidujId, szczegoly);

export default router;
