import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from "express";
import { rateLimit } from "express-rate-limit";
import type { AuthProvider } from "../config/auth.js";
import type { UsuarioAutenticado } from "../domain/types.js";
import { AppError, forbidden, unauthorized } from "../lib/errors.js";
import type { Store } from "../repositories/store.js";

/** Permite usar funções async nas rotas do Express 4 sem try/catch em todo lugar. */
export const h =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) =>
    fn(req, res, next).catch(next);

export const usuarioDe = (res: Response) => res.locals.usuario as UsuarioAutenticado;

/** Exige "Authorization: Bearer <token>" (ID token do Firebase ou token do modo local). */
export function autenticar(auth: AuthProvider): RequestHandler {
  return h(async (req, res, next) => {
    const [tipo, token] = (req.headers.authorization ?? "").split(" ");
    if (tipo !== "Bearer" || !token) throw unauthorized("Faça login para continuar.");
    const usuario = await auth.verificarToken(token);
    if (!usuario) throw unauthorized("Sessão expirada. Faça login novamente.");
    res.locals.usuario = usuario;
    next();
  });
}

/** Garante que o usuário autenticado tem perfil do tipo esperado. */
export function exigirPerfil(store: Store, colecao: "usuarios" | "lojistas"): RequestHandler {
  return h(async (_req, res, next) => {
    const perfil = await store.get(colecao, usuarioDe(res).uid);
    if (!perfil) {
      throw forbidden(colecao === "usuarios" ? "Área exclusiva para consumidores." : "Área exclusiva para lojistas.");
    }
    next();
  });
}

/** RNF05 - 60 requisições por minuto por chave de API. */
export const criarLimitePorChave = () =>
  rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => String(req.headers["x-api-key"] ?? req.ip),
  handler: (_req, res) =>
    res.status(429).json({ erro: "Limite de 60 requisições por minuto excedido. Tente novamente em instantes." }),
});

export const naoEncontrado: RequestHandler = (_req, res) => {
  res.status(404).json({ erro: "Rota não encontrada." });
};

export const tratarErros: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ erro: err.message, ...(err.detalhes ? { detalhes: err.detalhes } : {}) });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ erro: "JSON inválido no corpo da requisição." });
    return;
  }
  console.error(err);
  res.status(500).json({ erro: "Erro interno. Tente novamente mais tarde." });
};
