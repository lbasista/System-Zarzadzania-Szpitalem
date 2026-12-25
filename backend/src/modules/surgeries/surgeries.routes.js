import { Router } from "express";
import { ROLE } from "../../constants/roles.js";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajRoli, wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujListe, walidujZlecenie, walidujEdycje, walidujDecyzje } from "./surgeries.validation.js";
import { lista, szczegoly, zlec, edytuj, decyzja } from "./surgeries.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania);
router.use(wymagajRoli([ROLE.LEKARZ, ROLE.PIELEGNIARKA]));

router.get("/", walidujListe, lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", wymagajUprawnienia("operacje:zlec"), walidujZlecenie, zlec);
router.patch("/:id", wymagajUprawnienia("operacje:zlec"), walidujId, walidujEdycje, edytuj);
router.patch("/:id/room-r/approval", wymagajUprawnienia("sala-r:akceptuj"), walidujId, walidujDecyzje, decyzja);

export default router;
