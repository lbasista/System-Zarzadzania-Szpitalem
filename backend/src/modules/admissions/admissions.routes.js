import { Router } from "express";
import { ROLE } from "../../constants/roles.js";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajRoli, wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujListe, walidujPrzyjecie, walidujStan, walidujTransfer, walidujAkceptacje } from "./admissions.validation.js";
import { lista, szczegoly, przyjmij, edytuj, przenies, wypisz, zaakceptuj } from "./admissions.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania);
router.use(wymagajRoli([ROLE.LEKARZ, ROLE.PIELEGNIARKA]));

router.get("/", walidujListe, lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", wymagajUprawnienia("przyjecia:kwalifikuj"), walidujPrzyjecie, przyjmij);
router.patch("/:id", wymagajUprawnienia("karty:edytuj"), walidujId, walidujStan, edytuj);
router.patch("/:id/transfer", wymagajUprawnienia("karty:edytuj"), walidujId, walidujTransfer, przenies);
router.post("/:id/discharge", wymagajUprawnienia("wypisy:wystaw"), walidujId, wypisz);
router.patch("/:id/discharge/approval", wymagajUprawnienia("wypisy:akceptuj"), walidujId, walidujAkceptacje, zaakceptuj);

export default router;
