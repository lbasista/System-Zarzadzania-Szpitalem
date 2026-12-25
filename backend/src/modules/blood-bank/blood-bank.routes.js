import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujId, walidujZamowienie } from "./blood-bank.validation.js";
import { lista, szczegoly, zamow } from "./blood-bank.controller.js";

const router = Router();
router.use(wymagajLogowania, wymagajUprawnienia("krew:zamow"));

router.get("/", lista);
router.get("/:id", walidujId, szczegoly);
router.post("/", walidujZamowienie, zamow);

export default router;
