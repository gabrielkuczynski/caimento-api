import type { Contexto } from "../config/container.js";
import type { ChaveApi, CodigoAcesso, Consulta, Lojista, Medidas, UsuarioAutenticado } from "../domain/types.js";
import { agora } from "../domain/types.js";
import { FORMATO_CODIGO, gerarChaveApi, sha256 } from "../lib/crypto.js";
import { conflict, notFound, unauthorized } from "../lib/errors.js";

export class LojistasService {
  constructor(private readonly ctx: Contexto) {}

  /** US13 - cadastro da loja (CNPJ e e-mail únicos). */
  async criarPerfil(auth: UsuarioAutenticado, dados: { nomeLoja: string; cnpj: string; site?: string }) {
    const { store } = this.ctx;
    if (await store.get("lojistas", auth.uid)) throw conflict("Loja já cadastrada.");
    if (await store.get("usuarios", auth.uid)) throw conflict("Este e-mail já pertence a um consumidor.");
    if ((await store.where("lojistas", "cnpj", dados.cnpj)).length) throw conflict("Este CNPJ já está cadastrado.");
    const lojista: Lojista = {
      lojistaId: auth.uid,
      nomeLoja: dados.nomeLoja,
      cnpj: dados.cnpj,
      email: auth.email,
      site: dados.site ?? null,
      criadoEm: agora(),
    };
    await store.set("lojistas", auth.uid, lojista);
    return lojista;
  }

  async obterPerfil(uid: string) {
    const lojista = await this.ctx.store.get<Lojista>("lojistas", uid);
    if (!lojista) throw notFound("Loja não encontrada.");
    return lojista;
  }

  /** US14 - lista as chaves (nunca devolve o hash nem a chave completa). */
  async listarChaves(lojistaId: string) {
    const chaves = await this.ctx.store.where<ChaveApi>("chavesApi", "lojistaId", lojistaId);
    return chaves
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
      .map(({ id, prefixo, ativa, criadoEm, ultimoUsoEm, revogadaEm }) => ({
        id,
        prefixo,
        ativa,
        criadoEm,
        ultimoUsoEm,
        revogadaEm,
      }));
  }

  /** US14 - a chave completa é exibida uma única vez. */
  async criarChave(lojistaId: string) {
    const { chave, prefixo, hash } = gerarChaveApi();
    const doc: ChaveApi = {
      lojistaId,
      prefixo,
      hashChave: hash,
      ativa: true,
      criadoEm: agora(),
      ultimoUsoEm: null,
      revogadaEm: null,
    };
    const id = await this.ctx.store.add("chavesApi", doc);
    return { id, chave, prefixo, criadoEm: doc.criadoEm };
  }

  async revogarChave(lojistaId: string, chaveId: string) {
    const chave = await this.ctx.store.get<ChaveApi>("chavesApi", chaveId);
    if (!chave || chave.lojistaId !== lojistaId) throw notFound("Chave não encontrada.");
    await this.ctx.store.update("chavesApi", chaveId, { ativa: false, revogadaEm: agora() });
  }

  /** Valida o header x-api-key e devolve a chave encontrada. */
  async autenticarChave(chaveRecebida: string | undefined) {
    if (!chaveRecebida) throw unauthorized("Chave de API ausente. Envie o header x-api-key.");
    const [chave] = await this.ctx.store.where<ChaveApi>("chavesApi", "hashChave", sha256(chaveRecebida));
    if (!chave || !chave.ativa) throw unauthorized("Chave de API inválida ou revogada.");
    return chave;
  }

  /** US15 - consulta pública das medidas a partir do código; toda consulta vai para o histórico. */
  async consultarMedidas(chave: ChaveApi & { id: string }, codigoInformado: string) {
    const { store } = this.ctx;
    const codigo = codigoInformado.trim().toUpperCase();
    const momento = agora();
    await store.update("chavesApi", chave.id, { ultimoUsoEm: momento });

    const doc = FORMATO_CODIGO.test(codigo) ? await store.get<CodigoAcesso>("codigosAcesso", codigo) : null;
    const medidas = doc?.ativo ? await store.get<Medidas>("medidas", doc.usuarioId) : null;

    if (doc) {
      const consulta: Consulta = {
        codigo,
        usuarioId: doc.usuarioId,
        lojistaId: chave.lojistaId,
        chaveId: chave.id,
        status: medidas ? 200 : 404,
        consultadoEm: momento,
      };
      await store.add("consultas", consulta);
    }

    if (!medidas) throw notFound("Código inexistente ou revogado.");

    return {
      codigo,
      unidade: "cm",
      medidas: {
        busto: medidas.busto,
        torax: medidas.torax,
        cintura: medidas.cintura,
        quadril: medidas.quadril,
        coxa: medidas.coxa,
        calcado: medidas.numeroCalcado,
      },
      atualizadoEm: medidas.atualizadoEm,
    };
  }
}
