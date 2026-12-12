import { Router } from "express";
import { pool } from "../config/database.js";

const router = Router();

router.get("/", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.status(200).json({ status: "ok", database: "polaczono" });
    } catch (err) {
        console.error("Blad diagnostyki PostgreSQL:", err.message);
        res.status(503).json({
            status: "error",
            database: "brak polaczenia",
        });
    }
});

export default router;
