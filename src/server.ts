import { existsSync } from "node:fs";
import { lerEnv } from "./config/env.js";
import { criarContexto } from "./config/container.js";
import { criarApp } from "./app.js";

if (existsSync(".env")) process.loadEnvFile(".env");

const env = lerEnv();
const ctx = await criarContexto(env);
const app = criarApp(ctx);

app.listen(env.port, () => {
  const modo = ctx.auth.modo === "firebase" ? "Firebase (Auth + Firestore)" : `local (${env.dataFile})`;
  console.log(`Caimento API rodando em http://localhost:${env.port}`);
  console.log(`Modo de dados: ${modo}`);
  console.log(`Documentação: http://localhost:${env.port}/api/docs`);
});
