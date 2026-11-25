import type { Contexto } from "../config/container.js";
import type { Medidas } from "../domain/types.js";
import { agora } from "../domain/types.js";
import type { MedidasInput } from "../lib/validators.js";
import { notFound } from "../lib/errors.js";

export class MedidasService {
  constructor(private readonly ctx: Contexto) {}

  /** US06 - retorna null quando ainda não há medidas (o front convida a cadastrar). */
  async obter(uid: string) {
    return this.ctx.store.get<Medidas>("medidas", uid);
  }

  /** US05 / US07 - cadastra ou atualiza (renova atualizadoEm). */
  async salvar(uid: string, dados: MedidasInput) {
    const medidas: Medidas = { usuarioId: uid, ...dados, atualizadoEm: agora() };
    await this.ctx.store.set("medidas", uid, medidas);
    return medidas;
  }

  /** US08 - após excluir, a consulta pelo código passa a responder 404. */
  async excluir(uid: string) {
    if (!(await this.obter(uid))) throw notFound("Você ainda não cadastrou medidas.");
    await this.ctx.store.delete("medidas", uid);
  }
}
