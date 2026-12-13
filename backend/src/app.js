import express from "express";
import cors from "cors";
import "dotenv/config";
import apiRouter from "./routes/index.js";
import { obsluzBlad } from "./middleware/error.middleware.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api", apiRouter);
app.use(obsluzBlad);

export default app;
