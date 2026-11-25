import { Router } from "express";
import type { Contexto } from "../config/container.js";
import { criarControllers } from "../controllers/index.js";
import { autenticar, criarLimitePorChave, exigirPerfil, h } from "../middlewares/index.js";

export function criarRotas(ctx: Contexto) {
  const c = criarControllers(ctx);
  const r = Router();
  const logado = autenticar(ctx.auth);
  const consumidor = [logado, exigirPerfil(ctx.store, "usuarios")];
  const lojista = [logado, exigirPerfil(ctx.store, "lojistas")];

  r.get("/health", (_req, res) => res.json({ status: "ok" }));
  r.get("/config", h(c.config));

  // Autenticação própria só existe no modo local (no modo Firebase o front usa o Firebase Auth).
  if (ctx.auth.modo === "local") {
    r.post("/auth/registrar", h(c.authLocal.registrar));
    r.post("/auth/entrar", h(c.authLocal.entrar));
    r.post("/auth/esqueci-senha", h(c.authLocal.esqueciSenha));
    r.post("/auth/redefinir-senha", h(c.authLocal.redefinirSenha));
  }

  r.get("/me", logado, h(c.quemSou));

  // Consumidor
  r.post("/usuarios", logado, h(c.criarUsuario)); //                US01
  r.delete("/usuarios/me", ...consumidor, h(c.excluirConta)); //     US04
  r.get("/medidas", ...consumidor, h(c.obterMedidas)); //            US06
  r.put("/medidas", ...consumidor, h(c.salvarMedidas)); //           US05 / US07
  r.delete("/medidas", ...consumidor, h(c.excluirMedidas)); //       US08
  r.get("/codigos/atual", ...consumidor, h(c.codigoAtual)); //       US10
  r.post("/codigos", ...consumidor, h(c.gerarCodigo)); //            US09
  r.post("/codigos/regenerar", ...consumidor, h(c.regenerarCodigo)); // US11
  r.get("/consultas", ...consumidor, h(c.historico)); //             US12

  // Lojista
  r.post("/lojistas", logado, h(c.criarLojista)); //                 US13
  r.get("/lojistas/chaves", ...lojista, h(c.listarChaves)); //       US14
  r.post("/lojistas/chaves", ...lojista, h(c.criarChave)); //        US14
  r.delete("/lojistas/chaves/:id", ...lojista, h(c.revogarChave)); // US14

  // API pública para e-commerces (header x-api-key)                 US15
  r.get("/medidas/:codigo", criarLimitePorChave(), h(c.consultaPublica));

  return r;
}
