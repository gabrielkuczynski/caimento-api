import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import type { Contexto } from "./config/container.js";
import { criarRotas } from "./routes/index.js";
import { naoEncontrado, tratarErros } from "./middlewares/index.js";
import { openapi } from "./docs/openapi.js";

export function criarApp(ctx: Contexto) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Render/Vercel ficam atrás de proxy (IP correto no rate limit)
  app.use(cors());
  app.use(express.json({ limit: "20kb" }));

  app.get("/", (_req, res) => res.redirect("/api/docs"));
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: "Caimento API - Documentação" }));
  app.get("/api/openapi.json", (_req, res) => res.json(openapi));
  app.use("/api/v1", criarRotas(ctx));

  app.use(naoEncontrado);
  app.use(tratarErros);
  return app;
}
