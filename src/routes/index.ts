import { Router } from "express";

export const routes = Router();

routes.get("/health", (_req, res) => res.json({ status: "ok" }));

// Rotas previstas (implementação a partir da Sprint 2):
// POST   /usuarios                     US01 - cadastro de conta
// GET    /medidas                      US06 - visualizar medidas (consumidor autenticado)
// PUT    /medidas                      US05/US07 - cadastrar/editar medidas
// DELETE /medidas                      US08 - excluir medidas
// POST   /codigos                      US09/US11 - gerar/regenerar código
// GET    /consultas                    US12 - histórico de consultas
// DELETE /usuarios/me                  US04 - excluir conta
// POST   /lojistas                     US13 - cadastro de lojista
// POST   /lojistas/chaves              US14 - gerar chave de API
// DELETE /lojistas/chaves/:id          US14 - revogar chave de API
// GET    /medidas/:codigo              US15 - consulta pública por código (header x-api-key)
