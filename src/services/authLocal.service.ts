import { assinarJwt, conferirSenha, gerarTokenAleatorio, hashSenha, sha256 } from "../lib/crypto.js";
import { conflict, unauthorized, badRequest } from "../lib/errors.js";
import type { Contexto } from "../config/container.js";
import type { CredencialLocal } from "../domain/types.js";
import { randomUUID } from "node:crypto";

const UMA_HORA_MS = 60 * 60 * 1000;

/** Autenticação do modo local (equivalente ao que o Firebase Authentication faz em produção). */
export class AuthLocalService {
  constructor(private readonly ctx: Contexto) {}

  private emitirToken(uid: string, email: string) {
    return { token: assinarJwt({ sub: uid, email }, this.ctx.env.jwtSecret), uid, email };
  }

  async registrar(email: string, senha: string) {
    const existentes = await this.ctx.store.where<CredencialLocal>("credenciaisLocais", "email", email);
    if (existentes.length) throw conflict("Este e-mail já está cadastrado.");
    const uid = randomUUID().replace(/-/g, "").slice(0, 28);
    await this.ctx.store.set<CredencialLocal>("credenciaisLocais", uid, {
      email,
      senhaHash: hashSenha(senha),
      resetTokenHash: null,
      resetExpiraEm: null,
    });
    return this.emitirToken(uid, email);
  }

  async entrar(email: string, senha: string) {
    const [cred] = await this.ctx.store.where<CredencialLocal>("credenciaisLocais", "email", email);
    if (!cred || !conferirSenha(senha, cred.senhaHash)) throw unauthorized("E-mail ou senha inválidos.");
    return this.emitirToken(cred.id, cred.email);
  }

  /**
   * Gera o link de redefinição (válido por 1 hora). Sem servidor de e-mail no modo local,
   * o link é exibido no console da API e devolvido na resposta para fins de demonstração.
   */
  async solicitarRedefinicao(email: string) {
    const [cred] = await this.ctx.store.where<CredencialLocal>("credenciaisLocais", "email", email);
    if (!cred) return { linkDev: null }; // não revela se o e-mail existe
    const token = gerarTokenAleatorio();
    await this.ctx.store.update("credenciaisLocais", cred.id, {
      resetTokenHash: sha256(token),
      resetExpiraEm: new Date(Date.now() + UMA_HORA_MS).toISOString(),
    });
    const link = `${this.ctx.env.webUrl}/redefinir-senha?token=${token}`;
    console.log(`[modo local] Link de redefinição de senha para ${email}: ${link}`);
    return { linkDev: link };
  }

  async redefinirSenha(token: string, novaSenha: string) {
    const [cred] = await this.ctx.store.where<CredencialLocal>("credenciaisLocais", "resetTokenHash", sha256(token));
    if (!cred || !cred.resetExpiraEm || new Date(cred.resetExpiraEm).getTime() < Date.now()) {
      throw badRequest("Link de redefinição inválido ou expirado.");
    }
    await this.ctx.store.update("credenciaisLocais", cred.id, {
      senhaHash: hashSenha(novaSenha),
      resetTokenHash: null,
      resetExpiraEm: null,
    });
  }
}
