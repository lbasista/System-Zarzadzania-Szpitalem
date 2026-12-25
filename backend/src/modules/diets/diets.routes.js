import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujRaport } from "./diets.validation.js";
import { raport, plikRaportu } from "./diets.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania, wymagajUprawnienia("diety:raport"));

router.get("/report", walidujRaport, raport);
router.get("/report.csv", walidujRaport, plikRaportu);

export default router;
