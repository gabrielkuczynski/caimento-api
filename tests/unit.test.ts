import { describe, expect, it } from "vitest";
import { createPrivateKey, generateKeyPairSync } from "node:crypto";
import { lerEnv, normalizarChavePrivada } from "../src/config/env.js";
import { cnpjValido, medidasSchema } from "../src/lib/validators.js";
import { FORMATO_CODIGO, assinarJwt, gerarChaveApi, gerarCodigoAcesso, sha256, verificarJwt, hashSenha, conferirSenha } from "../src/lib/crypto.js";

describe("chave privada do Firebase vinda do painel de deploy", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const escapada = pem.replace(/\n/g, "\\n");
  const formas = {
    "quebras reais": pem,
    "\\n escrito": escapada,
    "com aspas duplas": `"${escapada}"`,
    "com aspas simples": `'${pem}'`,
    "com \\r\\n": pem.replace(/\n/g, "\r\n"),
  };
  for (const [nome, valor] of Object.entries(formas)) {
    it(`aceita a chave ${nome}`, () => {
      const chave = normalizarChavePrivada(valor)!;
      expect(() => createPrivateKey(chave)).not.toThrow();
      expect(lerEnv({ FIREBASE_PROJECT_ID: '"p"', FIREBASE_CLIENT_EMAIL: "e", FIREBASE_PRIVATE_KEY: valor }).firebase?.projectId).toBe("p");
    });
  }
});

describe("código de acesso (US09)", () => {
  it("segue o formato CA-XXXX-XXXX sem caracteres ambíguos", () => {
    for (let i = 0; i < 500; i++) {
      const c = gerarCodigoAcesso();
      expect(c).toMatch(FORMATO_CODIGO);
      expect(c.slice(3)).not.toMatch(/[01ILO]/);
    }
  });
});

describe("chave de API (US14)", () => {
  it("gera chave ca_live_, prefixo de 12 caracteres e hash SHA-256", () => {
    const { chave, prefixo, hash } = gerarChaveApi();
    expect(chave.startsWith("ca_live_")).toBe(true);
    expect(prefixo).toBe(chave.slice(0, 12));
    expect(hash).toBe(sha256(chave));
    expect(hash).not.toContain(chave);
  });
});

describe("validação de medidas (US05)", () => {
  const ok = { busto: 92, torax: 98, cintura: 81, quadril: 99, coxa: 56, numeroCalcado: 41 };

  it("aceita valores dentro das faixas", () => {
    expect(medidasSchema.safeParse(ok).success).toBe(true);
  });

  it.each([
    ["busto abaixo de 30", { ...ok, busto: 29 }],
    ["cintura acima de 200", { ...ok, cintura: 201 }],
    ["calçado acima de 50", { ...ok, numeroCalcado: 51 }],
    ["calçado fracionado", { ...ok, numeroCalcado: 40.5 }],
    ["valor negativo", { ...ok, coxa: -5 }],
    ["campo ausente", { busto: 92 }],
    ["texto no lugar de número", { ...ok, quadril: "99" }],
  ])("rejeita %s", (_nome, dados) => {
    expect(medidasSchema.safeParse(dados).success).toBe(false);
  });
});

describe("CNPJ (US13)", () => {
  it("valida dígitos verificadores", () => {
    expect(cnpjValido("11.222.333/0001-81")).toBe(true);
    expect(cnpjValido("11222333000181")).toBe(true);
    expect(cnpjValido("11.222.333/0001-82")).toBe(false);
    expect(cnpjValido("00000000000000")).toBe(false);
    expect(cnpjValido("123")).toBe(false);
  });
});

describe("segurança do modo local", () => {
  it("senha com hash e salt", () => {
    const h = hashSenha("minhasenha123");
    expect(h).not.toContain("minhasenha123");
    expect(conferirSenha("minhasenha123", h)).toBe(true);
    expect(conferirSenha("outrasenha", h)).toBe(false);
  });

  it("JWT assinado e com expiração", () => {
    const t = assinarJwt({ sub: "u1" }, "segredo");
    expect(verificarJwt(t, "segredo")?.sub).toBe("u1");
    expect(verificarJwt(t, "outro-segredo")).toBeNull();
    expect(verificarJwt(assinarJwt({ sub: "u1" }, "segredo", -10), "segredo")).toBeNull();
  });
});
