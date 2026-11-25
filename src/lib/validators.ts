import { z } from "zod";
import { AppError } from "./errors.js";

const medidaCm = (nome: string) =>
  z
    .number({ required_error: `${nome} é obrigatório.`, invalid_type_error: `${nome} deve ser um número.` })
    .min(30, `${nome} deve estar entre 30 e 200 cm.`)
    .max(200, `${nome} deve estar entre 30 e 200 cm.`);

export const medidasSchema = z.object({
  busto: medidaCm("Busto"),
  torax: medidaCm("Tórax"),
  cintura: medidaCm("Cintura"),
  quadril: medidaCm("Quadril"),
  coxa: medidaCm("Coxa"),
  numeroCalcado: z
    .number({ required_error: "Número do calçado é obrigatório.", invalid_type_error: "Número do calçado deve ser um número." })
    .int("Número do calçado deve ser inteiro.")
    .min(15, "Número do calçado deve estar entre 15 e 50.")
    .max(50, "Número do calçado deve estar entre 15 e 50."),
});
export type MedidasInput = z.infer<typeof medidasSchema>;

export const emailSchema = z.string().trim().toLowerCase().email("E-mail inválido.");
export const senhaSchema = z.string().min(8, "A senha deve ter no mínimo 8 caracteres.");

export const cadastroUsuarioSchema = z.object({
  nome: z.string().trim().min(2, "Informe seu nome."),
  consentimentoLGPD: z.literal(true, {
    errorMap: () => ({ message: "É preciso aceitar os Termos de Uso e a Política de Privacidade." }),
  }),
});

export const cadastroLojistaSchema = z.object({
  nomeLoja: z.string().trim().min(2, "Informe o nome da loja."),
  cnpj: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine(cnpjValido, "CNPJ inválido."),
  site: z.string().trim().url("Site inválido.").optional().or(z.literal("").transform(() => undefined)),
});

export const credenciaisSchema = z.object({ email: emailSchema, senha: senhaSchema });

export const excluirContaSchema = z.object({
  confirmacao: z.literal("EXCLUIR", { errorMap: () => ({ message: "Digite EXCLUIR para confirmar." }) }),
});

/** Valida os dígitos verificadores do CNPJ. */
export function cnpjValido(cnpj: string): boolean {
  const n = cnpj.replace(/\D/g, "");
  if (n.length !== 14 || /^(\d)\1{13}$/.test(n)) return false;
  const digito = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = base.split("").reduce((acc, d, i) => acc + Number(d) * pesos[i], 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const d1 = digito(n.slice(0, 12));
  const d2 = digito(n.slice(0, 12) + d1);
  return n.endsWith(`${d1}${d2}`);
}

export function validar<T extends z.ZodTypeAny>(schema: T, dados: unknown): z.infer<T> {
  const r = schema.safeParse(dados);
  if (!r.success) {
    const erros = r.error.issues.map((i) => ({ campo: i.path.join("."), mensagem: i.message }));
    throw new AppError(400, erros[0]?.mensagem ?? "Dados inválidos.", erros);
  }
  return r.data;
}
