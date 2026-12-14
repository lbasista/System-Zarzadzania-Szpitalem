import { Router } from "express";
import authRouter from "../modules/auth/auth.routes.js";
import departmentsRouter from "../modules/departments/departments.routes.js";
import healthRouter from "./health.routes.js";

const router = Router();

router.use("/auth", authRouter);
router.use("/departments", departmentsRouter);
router.use("/health", healthRouter);

export default router;
