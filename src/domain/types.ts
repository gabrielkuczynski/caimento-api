// Documentos do banco, conforme a modelagem da Fase 1 (datas salvas em ISO 8601).

export interface Usuario {
  [k: string]: unknown;
  uid: string;
  nome: string;
  email: string;
  tipo: "consumidor";
  consentimentoLGPD: boolean;
  consentimentoEm: string;
  criadoEm: string;
}

export interface Medidas {
  [k: string]: unknown;
  usuarioId: string;
  busto: number;
  torax: number;
  cintura: number;
  quadril: number;
  coxa: number;
  numeroCalcado: number;
  atualizadoEm: string;
}

export interface CodigoAcesso {
  [k: string]: unknown;
  codigo: string;
  usuarioId: string;
  ativo: boolean;
  criadoEm: string;
  revogadoEm: string | null;
}

export interface Consulta {
  [k: string]: unknown;
  codigo: string;
  usuarioId: string;
  lojistaId: string;
  chaveId: string;
  status: 200 | 404;
  consultadoEm: string;
}

export interface Lojista {
  [k: string]: unknown;
  lojistaId: string;
  nomeLoja: string;
  cnpj: string;
  email: string;
  site: string | null;
  criadoEm: string;
}

export interface ChaveApi {
  [k: string]: unknown;
  lojistaId: string;
  prefixo: string;
  hashChave: string;
  ativa: boolean;
  criadoEm: string;
  ultimoUsoEm: string | null;
  revogadaEm: string | null;
}

/** Somente no modo local (no modo Firebase as senhas ficam no Firebase Authentication). */
export interface CredencialLocal {
  [k: string]: unknown;
  email: string;
  senhaHash: string;
  resetTokenHash: string | null;
  resetExpiraEm: string | null;
}

export interface UsuarioAutenticado {
  uid: string;
  email: string;
}

export const agora = () => new Date().toISOString();
