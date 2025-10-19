import express from "express";
import dotenv from "dotenv";
import userRoutes from "./modules/user/user.routes";
import "reflect-metadata";
import { AppDataSource } from "./config/database";

dotenv.config();

const app = express();
app.use(express.json());
app.use("/api/users", userRoutes);

AppDataSource.initialize()
  .then(() => console.log("Database initialized"))
  .catch(err => console.error("Database init error:", err));

export default app;
