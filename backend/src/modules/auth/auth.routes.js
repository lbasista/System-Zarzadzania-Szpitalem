import { Router } from "express";
import { zaloguj } from "./auth.controller.js";
import { walidujLogowanie } from "./auth.validation.js";

const router = Router();

router.post("/login", walidujLogowanie, zaloguj);

export default router;
