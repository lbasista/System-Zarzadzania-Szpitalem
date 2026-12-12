import { Router } from "express";
import loginRouter from "./login.js";
import healthRouter from "./health.routes.js";

const router = Router();

router.use("/auth", loginRouter);
router.use("/health", healthRouter);

export default router;
