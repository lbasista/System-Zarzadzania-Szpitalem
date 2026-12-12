import express from "express";
import cors from "cors";
import "dotenv/config";
import apiRouter from "./routes/index.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api", apiRouter);

export default app;
