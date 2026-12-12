import express from "express";
import cors from "cors";
import "dotenv/config";
import { pool } from "./config/database.js";
import loginRouter from "./routes/login.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use("/api/auth", loginRouter);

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

app.listen(PORT, () => {
    console.log("Serwer ZSZS dziala na porcie ${PORT}");
});
