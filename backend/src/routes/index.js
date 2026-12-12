import { Router } from "express";
import loginRouter from "./login.js";

const router = Router();

router.use("/auth", loginRouter);

export default router;
