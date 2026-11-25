import type { Contexto } from "../config/container.js";
import type { CodigoAcesso, Consulta, Lojista } from "../domain/types.js";
import { agora } from "../domain/types.js";
import { gerarCodigoAcesso } from "../lib/crypto.js";
import { badRequest, conflict, notFound } from "../lib/errors.js";

export class CodigosService {
  constructor(private readonly ctx: Contexto) {}

  async ativo(uid: string) {
    const codigos = await this.ctx.store.where<CodigoAcesso>("codigosAcesso", "usuarioId", uid);
    return codigos.find((c) => c.ativo) ?? null;
  }

  private async novoCodigoUnico(): Promise<string> {
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const codigo = gerarCodigoAcesso();
      if (!(await this.ctx.store.get("codigosAcesso", codigo))) return codigo;
    }
    throw new Error("Não foi possível gerar um código único.");
  }

  private async criar(uid: string) {
    const codigo = await this.novoCodigoUnico();
    const doc: CodigoAcesso = { codigo, usuarioId: uid, ativo: true, criadoEm: agora(), revogadoEm: null };
    await this.ctx.store.set("codigosAcesso", codigo, doc);
    return doc;
  }

  /** US09 - só gera após cadastrar medidas; apenas um código ativo por usuário. */
  async gerar(uid: string) {
    if (!(await this.ctx.store.get("medidas", uid))) {
      throw badRequest("Cadastre suas medidas antes de gerar o código.");
    }
    if (await this.ativo(uid)) throw conflict("Você já possui um código ativo. Use “Regenerar” para trocar.");
    return this.criar(uid);
  }

  /** US11 - revoga o código atual imediatamente e cria outro. */
  async regenerar(uid: string) {
    const atual = await this.ativo(uid);
    if (!atual) throw notFound("Você ainda não possui um código ativo.");
    await this.ctx.store.update("codigosAcesso", atual.codigo, { ativo: false, revogadoEm: agora() });
    return this.criar(uid);
  }

  /** US12 - consultas feitas ao código do usuário, da mais recente para a mais antiga. */
  async historico(uid: string) {
    const consultas = await this.ctx.store.where<Consulta>("consultas", "usuarioId", uid);
    const nomes = new Map<string, string>();
    for (const id of new Set(consultas.map((c) => c.lojistaId))) {
      const loja = await this.ctx.store.get<Lojista>("lojistas", id);
      nomes.set(id, loja?.nomeLoja ?? "Loja removida");
    }
    return consultas
      .sort((a, b) => b.consultadoEm.localeCompare(a.consultadoEm))
      .map((c) => ({
        id: c.id,
        loja: nomes.get(c.lojistaId)!,
        codigo: c.codigo,
        status: c.status,
        consultadoEm: c.consultadoEm,
      }));
  }
}
