import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujIlosc } from "./pharmacy.validation.js";
import { lista, alerty, pobranie, zamow, zamowienia, odbior } from "./pharmacy.controller.js";

const router = Router();
router.use(wymagajLogowania);

router.get("/", lista);
router.get("/alerty", wymagajUprawnienia("leki:zamow"), alerty);
router.get("/zamowienia", zamowienia);
router.post("/:id/pobranie", wymagajUprawnienia("leki:stan"), walidujId, walidujIlosc, pobranie);
router.post("/:id/zamowienia", wymagajUprawnienia("leki:zamow"), walidujId, walidujIlosc, zamow);
router.patch("/zamowienia/:id/odbior", wymagajUprawnienia("leki:odbierz"), walidujId, odbior);

export default router;
