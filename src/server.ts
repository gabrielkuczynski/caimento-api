import express from "express";
import cors from "cors";
import { routes } from "./routes/index.js";

const app = express();
app.use(cors());
app.use(express.json());
app.use("/api/v1", routes);

const port = Number(process.env.PORT ?? 3333);
app.listen(port, () => console.log(`Caimento API rodando na porta ${port}`));
