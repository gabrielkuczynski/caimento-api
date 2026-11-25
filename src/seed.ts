/**
 * Cria dados de demonstração no MODO LOCAL (data/db.json):
 * um consumidor com medidas e código, e uma loja com chave de API.
 * Uso: npm run seed
 */
import { existsSync } from "node:fs";
import { lerEnv } from "./config/env.js";
import { criarContexto } from "./config/container.js";
import { AuthLocalService } from "./services/authLocal.service.js";
import { UsuariosService } from "./services/usuarios.service.js";
import { MedidasService } from "./services/medidas.service.js";
import { CodigosService } from "./services/codigos.service.js";
import { LojistasService } from "./services/lojistas.service.js";

// Credenciais de TESTE, válidas apenas no modo local.
export const DEMO = {
  senha: "Caimento@2026",
  consumidor: { nome: "Gabriel Kuczynski", email: "gabriel@caimento.test" },
  lojista: { nomeLoja: "Moda Sul Store", cnpj: "11222333000181", email: "loja@caimento.test" },
  medidas: { busto: 92, torax: 98, cintura: 81, quadril: 99, coxa: 56, numeroCalcado: 41 },
};

if (existsSync(".env")) process.loadEnvFile(".env");
const env = lerEnv();
if (env.firebase) {
  console.error("O seed só roda no modo local. Deixe as variáveis FIREBASE_* vazias.");
  process.exit(1);
}

const ctx = await criarContexto(env);
const auth = new AuthLocalService(ctx);

try {
  const c = await auth.registrar(DEMO.consumidor.email, DEMO.senha);
  await new UsuariosService(ctx).criarPerfil(c, { nome: DEMO.consumidor.nome, consentimentoLGPD: true });
  await new MedidasService(ctx).salvar(c.uid, DEMO.medidas);
  const codigo = await new CodigosService(ctx).gerar(c.uid);

  const l = await auth.registrar(DEMO.lojista.email, DEMO.senha);
  const lojistas = new LojistasService(ctx);
  await lojistas.criarPerfil(l, { nomeLoja: DEMO.lojista.nomeLoja, cnpj: DEMO.lojista.cnpj });
  const chave = await lojistas.criarChave(l.uid);

  console.log("Dados de demonstração criados em", env.dataFile);
  console.log(`Consumidor: ${DEMO.consumidor.email} | código ${codigo.codigo}`);
  console.log(`Lojista:    ${DEMO.lojista.email} | chave ${chave.chave}`);
  console.log("Senha das duas contas: veja DEMO.senha em src/seed.ts");
} catch (e) {
  console.error("Não foi possível criar os dados (já existem?). Apague data/db.json e rode de novo.");
  console.error((e as Error).message);
  process.exit(1);
}
