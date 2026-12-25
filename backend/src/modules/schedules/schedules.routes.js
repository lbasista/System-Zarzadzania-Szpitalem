import { Router } from "express";
import { ROLE } from "../../constants/roles.js";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajRoli, wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujListe, walidujNowy, walidujEdycje } from "./schedules.validation.js";
import { lista, szczegoly, dodaj, edytuj, anuluj } from "./schedules.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania, wymagajUprawnienia("grafik:wlasny"));

const zarzadzaj = wymagajRoli([ROLE.ORDYNATOR, ROLE.ODDZIALOWA]);
router.get("/", walidujListe, lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", zarzadzaj, walidujNowy, dodaj);
router.patch("/:id", zarzadzaj, walidujId, walidujEdycje, edytuj);
router.delete("/:id", zarzadzaj, walidujId, anuluj);

export default router;
