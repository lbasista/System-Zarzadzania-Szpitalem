import express from "express";
import cors from "cors";
import "dotenv/config";
import { pool } from "./config/database.js";
import apiRouter from "./routes/index.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api", apiRouter);

app.get("api/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.json({ status: "ok", database: "polaczono" });
    } catch (err) {
        res.json({
            status: "ok",
            database: "brak polaczenia",
            error: err.message,
        });
    }
});

export default app;
