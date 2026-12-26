import { Router } from "express";
import { wymagajLogowania } from "../../middleware/auth.middleware.js";
import { wymagajUprawnienia } from "../../middleware/roles.middleware.js";
import { walidujKoszt } from "./reports.validation.js";
import { oblozenie, raport, pdf, koszt } from "./reports.controller.js";

const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(wymagajLogowania);
router.get("/occupancy", wymagajUprawnienia("oblozenie:odczyt"), oblozenie);
router.get("/", wymagajUprawnienia("statystyki:odczyt"), raport);
router.get("/pdf", wymagajUprawnienia("raporty:pdf"), pdf);
router.post("/costs", wymagajUprawnienia("koszty:zapis"), walidujKoszt, koszt);

export default router;
