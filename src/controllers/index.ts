import type { Request, Response } from "express";
import type { Contexto } from "../config/container.js";
import { usuarioDe } from "../middlewares/index.js";
import { AuthLocalService } from "../services/authLocal.service.js";
import { CodigosService } from "../services/codigos.service.js";
import { LojistasService } from "../services/lojistas.service.js";
import { MedidasService } from "../services/medidas.service.js";
import { UsuariosService } from "../services/usuarios.service.js";
import {
  cadastroLojistaSchema,
  cadastroUsuarioSchema,
  credenciaisSchema,
  emailSchema,
  excluirContaSchema,
  medidasSchema,
  senhaSchema,
  validar,
} from "../lib/validators.js";
import { z } from "zod";
import type { ChaveApi } from "../domain/types.js";

/** Controllers: recebem a requisição, validam a entrada, chamam o service e devolvem a resposta. */
export function criarControllers(ctx: Contexto) {
  const usuarios = new UsuariosService(ctx);
  const medidas = new MedidasService(ctx);
  const codigos = new CodigosService(ctx);
  const lojistas = new LojistasService(ctx);
  const authLocal = new AuthLocalService(ctx);

  return {
    lojistasService: lojistas,

    config: async (_req: Request, res: Response) => {
      res.json({ modo: ctx.auth.modo, versao: "1.0.0" });
    },

    // ---------- Autenticação do modo local (US01, US02, US03) ----------
    authLocal: {
      registrar: async (req: Request, res: Response) => {
        const { email, senha } = validar(credenciaisSchema, req.body);
        res.status(201).json(await authLocal.registrar(email, senha));
      },
      entrar: async (req: Request, res: Response) => {
        const { email, senha } = validar(
          z.object({ email: emailSchema, senha: z.string().min(1, "Informe a senha.") }),
          req.body,
        );
        res.json(await authLocal.entrar(email, senha));
      },
      esqueciSenha: async (req: Request, res: Response) => {
        const { email } = validar(z.object({ email: emailSchema }), req.body);
        const { linkDev } = await authLocal.solicitarRedefinicao(email);
        res.json({ mensagem: "Se o e-mail estiver cadastrado, enviaremos um link de redefinição.", linkDev });
      },
      redefinirSenha: async (req: Request, res: Response) => {
        const { token, senha } = validar(z.object({ token: z.string().min(1), senha: senhaSchema }), req.body);
        await authLocal.redefinirSenha(token, senha);
        res.json({ mensagem: "Senha redefinida com sucesso." });
      },
    },

    // ---------- Consumidor ----------
    quemSou: async (_req: Request, res: Response) => {
      res.json(await usuarios.quemSou(usuarioDe(res).uid));
    },
    criarUsuario: async (req: Request, res: Response) => {
      const dados = validar(cadastroUsuarioSchema, req.body);
      res.status(201).json(await usuarios.criarPerfil(usuarioDe(res), dados));
    },
    excluirConta: async (req: Request, res: Response) => {
      validar(excluirContaSchema, req.body);
      await usuarios.excluirConta(usuarioDe(res).uid);
      res.status(204).end();
    },
    obterMedidas: async (_req: Request, res: Response) => {
      res.json({ medidas: await medidas.obter(usuarioDe(res).uid) });
    },
    salvarMedidas: async (req: Request, res: Response) => {
      const dados = validar(medidasSchema, req.body);
      res.json({ medidas: await medidas.salvar(usuarioDe(res).uid, dados), mensagem: "Medidas salvas com sucesso!" });
    },
    excluirMedidas: async (_req: Request, res: Response) => {
      await medidas.excluir(usuarioDe(res).uid);
      res.status(204).end();
    },
    codigoAtual: async (_req: Request, res: Response) => {
      res.json({ codigo: await codigos.ativo(usuarioDe(res).uid) });
    },
    gerarCodigo: async (_req: Request, res: Response) => {
      res.status(201).json({ codigo: await codigos.gerar(usuarioDe(res).uid) });
    },
    regenerarCodigo: async (_req: Request, res: Response) => {
      res.status(201).json({ codigo: await codigos.regenerar(usuarioDe(res).uid) });
    },
    historico: async (_req: Request, res: Response) => {
      res.json({ consultas: await codigos.historico(usuarioDe(res).uid) });
    },

    // ---------- Lojista ----------
    criarLojista: async (req: Request, res: Response) => {
      const dados = validar(cadastroLojistaSchema, req.body);
      res.status(201).json(await lojistas.criarPerfil(usuarioDe(res), dados));
    },
    listarChaves: async (_req: Request, res: Response) => {
      res.json({ chaves: await lojistas.listarChaves(usuarioDe(res).uid) });
    },
    criarChave: async (_req: Request, res: Response) => {
      res.status(201).json(await lojistas.criarChave(usuarioDe(res).uid));
    },
    revogarChave: async (req: Request, res: Response) => {
      await lojistas.revogarChave(usuarioDe(res).uid, req.params.id);
      res.status(204).end();
    },

    // ---------- API pública (US15) ----------
    consultaPublica: async (req: Request, res: Response) => {
      const chave = await lojistas.autenticarChave(req.header("x-api-key"));
      res.json(await lojistas.consultarMedidas(chave as ChaveApi & { id: string }, req.params.codigo));
    },
  };
}
