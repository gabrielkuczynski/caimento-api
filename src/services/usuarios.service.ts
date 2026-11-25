import type { Contexto } from "../config/container.js";
import type { CodigoAcesso, Consulta, Lojista, Usuario, UsuarioAutenticado } from "../domain/types.js";
import { agora } from "../domain/types.js";
import { conflict, notFound } from "../lib/errors.js";

export class UsuariosService {
  constructor(private readonly ctx: Contexto) {}

  /** US01 - cria o perfil do consumidor (a credencial já foi criada no Firebase Auth / modo local). */
  async criarPerfil(auth: UsuarioAutenticado, dados: { nome: string; consentimentoLGPD: true }) {
    if (await this.ctx.store.get("usuarios", auth.uid)) throw conflict("Perfil já cadastrado.");
    if (await this.ctx.store.get("lojistas", auth.uid)) throw conflict("Este e-mail já pertence a uma loja.");
    const momento = agora();
    const usuario: Usuario = {
      uid: auth.uid,
      nome: dados.nome,
      email: auth.email,
      tipo: "consumidor",
      consentimentoLGPD: true,
      consentimentoEm: momento,
      criadoEm: momento,
    };
    await this.ctx.store.set("usuarios", auth.uid, usuario);
    return usuario;
  }

  async obterPerfil(uid: string) {
    const usuario = await this.ctx.store.get<Usuario>("usuarios", uid);
    if (!usuario) throw notFound("Perfil não encontrado.");
    return usuario;
  }

  /** Identifica se o usuário logado é consumidor, lojista ou ainda não tem perfil. */
  async quemSou(uid: string) {
    const usuario = await this.ctx.store.get<Usuario>("usuarios", uid);
    if (usuario) return { tipo: "consumidor" as const, perfil: usuario };
    const lojista = await this.ctx.store.get<Lojista>("lojistas", uid);
    if (lojista) return { tipo: "lojista" as const, perfil: lojista };
    return { tipo: null, perfil: null };
  }

  /** US04 - exclusão definitiva: perfil, medidas, códigos, histórico e credencial. */
  async excluirConta(uid: string) {
    await this.obterPerfil(uid);
    const { store } = this.ctx;
    const codigos = await store.where<CodigoAcesso>("codigosAcesso", "usuarioId", uid);
    const consultas = await store.where<Consulta>("consultas", "usuarioId", uid);
    await Promise.all([
      ...codigos.map((c) => store.delete("codigosAcesso", c.id)),
      ...consultas.map((c) => store.delete("consultas", c.id)),
      store.delete("medidas", uid),
      store.delete("usuarios", uid),
    ]);
    await this.ctx.auth.excluirUsuario(uid);
  }
}
