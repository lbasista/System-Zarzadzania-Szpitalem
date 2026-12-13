import { Router } from "express";
import { zaloguj, pobierzProfil, wyloguj } from "./auth.controller.js";
import { walidujLogowanie } from "./auth.validation.js";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";

const router = Router();

router.post("/login", walidujLogowanie, zaloguj);
router.get("/me", wymagajLogowania, pobierzProfil);
router.post("/logout", wymagajLogowania, wyloguj);

export default router;
