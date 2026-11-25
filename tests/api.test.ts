import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { criarApp } from "../src/app.js";
import { lerEnv } from "../src/config/env.js";
import { JsonStore } from "../src/repositories/jsonStore.js";
import { LocalAuthProvider } from "../src/config/auth.js";

const MEDIDAS = { busto: 92, torax: 98, cintura: 81, quadril: 99, coxa: 56, numeroCalcado: 41 };
let app: Express;

beforeEach(() => {
  const env = { ...lerEnv({}), dataFile: null, jwtSecret: "teste" };
  const store = new JsonStore(null);
  app = criarApp({ env, store, auth: new LocalAuthProvider(store, env.jwtSecret) });
});

async function novoConsumidor(email = "ana@email.com") {
  const { body } = await request(app).post("/api/v1/auth/registrar").send({ email, senha: "senha1234" });
  const auth = { Authorization: `Bearer ${body.token}` };
  await request(app).post("/api/v1/usuarios").set(auth).send({ nome: "Ana", consentimentoLGPD: true }).expect(201);
  return auth;
}

async function novoLojista() {
  const { body } = await request(app).post("/api/v1/auth/registrar").send({ email: "loja@email.com", senha: "senha1234" });
  const auth = { Authorization: `Bearer ${body.token}` };
  await request(app).post("/api/v1/lojistas").set(auth).send({ nomeLoja: "Moda Sul", cnpj: "11.222.333/0001-81" }).expect(201);
  const { body: chave } = await request(app).post("/api/v1/lojistas/chaves").set(auth).expect(201);
  return { auth, chave };
}

describe("US01/US02/US03 - conta e autenticação", () => {
  it("cadastra, entra e rejeita senha errada", async () => {
    await novoConsumidor();
    await request(app).post("/api/v1/auth/registrar").send({ email: "ana@email.com", senha: "senha1234" }).expect(409);
    await request(app).post("/api/v1/auth/entrar").send({ email: "ana@email.com", senha: "senha1234" }).expect(200);
    const r = await request(app).post("/api/v1/auth/entrar").send({ email: "ana@email.com", senha: "errada123" });
    expect(r.status).toBe(401);
    expect(r.body.erro).toBe("E-mail ou senha inválidos.");
  });

  it("exige senha de 8 caracteres e aceite da LGPD", async () => {
    await request(app).post("/api/v1/auth/registrar").send({ email: "a@b.com", senha: "123" }).expect(400);
    const { body } = await request(app).post("/api/v1/auth/registrar").send({ email: "a@b.com", senha: "senha1234" });
    await request(app)
      .post("/api/v1/usuarios")
      .set({ Authorization: `Bearer ${body.token}` })
      .send({ nome: "A", consentimentoLGPD: false })
      .expect(400);
  });

  it("bloqueia rotas internas sem token", async () => {
    await request(app).get("/api/v1/medidas").expect(401);
  });

  it("redefine a senha e invalida a antiga", async () => {
    await novoConsumidor();
    const { body } = await request(app).post("/api/v1/auth/esqueci-senha").send({ email: "ana@email.com" }).expect(200);
    const token = new URL(body.linkDev).searchParams.get("token");
    await request(app).post("/api/v1/auth/redefinir-senha").send({ token, senha: "novasenha99" }).expect(200);
    await request(app).post("/api/v1/auth/entrar").send({ email: "ana@email.com", senha: "senha1234" }).expect(401);
    await request(app).post("/api/v1/auth/entrar").send({ email: "ana@email.com", senha: "novasenha99" }).expect(200);
    await request(app).post("/api/v1/auth/redefinir-senha").send({ token, senha: "outra12345" }).expect(400);
  });
});

describe("US05-US08 - medidas", () => {
  it("cadastra, visualiza, edita e exclui", async () => {
    const auth = await novoConsumidor();
    expect((await request(app).get("/api/v1/medidas").set(auth)).body.medidas).toBeNull();

    const salvo = await request(app).put("/api/v1/medidas").set(auth).send(MEDIDAS).expect(200);
    expect(salvo.body.mensagem).toBe("Medidas salvas com sucesso!");

    await request(app).put("/api/v1/medidas").set(auth).send({ ...MEDIDAS, cintura: 250 }).expect(400);
    await request(app).put("/api/v1/medidas").set(auth).send({ ...MEDIDAS, cintura: 79 }).expect(200);
    expect((await request(app).get("/api/v1/medidas").set(auth)).body.medidas.cintura).toBe(79);

    await request(app).delete("/api/v1/medidas").set(auth).expect(204);
    expect((await request(app).get("/api/v1/medidas").set(auth)).body.medidas).toBeNull();
  });
});

describe("US09-US16 - código, lojista e API pública", () => {
  it("fluxo completo: código, consulta pela loja, histórico, regeneração e revogação", async () => {
    const consumidor = await novoConsumidor();
    await request(app).post("/api/v1/codigos").set(consumidor).expect(400); // sem medidas
    await request(app).put("/api/v1/medidas").set(consumidor).send(MEDIDAS).expect(200);

    const { body: gerado } = await request(app).post("/api/v1/codigos").set(consumidor).expect(201);
    const codigo = gerado.codigo.codigo as string;
    expect(codigo).toMatch(/^CA-.{4}-.{4}$/);
    await request(app).post("/api/v1/codigos").set(consumidor).expect(409); // só um ativo

    const { auth: loja, chave } = await novoLojista();
    const key = { "x-api-key": chave.chave };

    // US15
    await request(app).get(`/api/v1/medidas/${codigo}`).expect(401);
    await request(app).get(`/api/v1/medidas/${codigo}`).set({ "x-api-key": "ca_live_falsa" }).expect(401);
    const consulta = await request(app).get(`/api/v1/medidas/${codigo}`).set(key).expect(200);
    expect(consulta.body).toMatchObject({ codigo, unidade: "cm", medidas: { busto: 92, calcado: 41 } });
    expect(JSON.stringify(consulta.body)).not.toContain("ana@email.com"); // RNF02
    await request(app).get(`/api/v1/medidas/CA-AAAA-AAAA`).set(key).expect(404);

    // US14 - painel não expõe hash; último uso registrado
    const { body: lista } = await request(app).get("/api/v1/lojistas/chaves").set(loja).expect(200);
    expect(lista.chaves[0]).not.toHaveProperty("hashChave");
    expect(lista.chaves[0].ultimoUsoEm).not.toBeNull();

    // US12
    const { body: hist } = await request(app).get("/api/v1/consultas").set(consumidor).expect(200);
    expect(hist.consultas).toHaveLength(1);
    expect(hist.consultas[0]).toMatchObject({ loja: "Moda Sul", status: 200 });

    // US11 - código antigo passa a 404
    const { body: novo } = await request(app).post("/api/v1/codigos/regenerar").set(consumidor).expect(201);
    expect(novo.codigo.codigo).not.toBe(codigo);
    await request(app).get(`/api/v1/medidas/${codigo}`).set(key).expect(404);
    await request(app).get(`/api/v1/medidas/${novo.codigo.codigo}`).set(key).expect(200);

    // US08 - sem medidas, 404
    await request(app).delete("/api/v1/medidas").set(consumidor).expect(204);
    await request(app).get(`/api/v1/medidas/${novo.codigo.codigo}`).set(key).expect(404);

    // US14 - chave revogada deixa de funcionar
    await request(app).delete(`/api/v1/lojistas/chaves/${chave.id}`).set(loja).expect(204);
    await request(app).get(`/api/v1/medidas/${novo.codigo.codigo}`).set(key).expect(401);
  });

  it("US13 - recusa CNPJ inválido e duplicado; separa áreas de consumidor e lojista", async () => {
    const consumidor = await novoConsumidor();
    const { auth: loja } = await novoLojista();
    const { body } = await request(app).post("/api/v1/auth/registrar").send({ email: "x@y.com", senha: "senha1234" });
    const outro = { Authorization: `Bearer ${body.token}` };
    await request(app).post("/api/v1/lojistas").set(outro).send({ nomeLoja: "Loja X", cnpj: "11.222.333/0001-00" }).expect(400);
    await request(app).post("/api/v1/lojistas").set(outro).send({ nomeLoja: "Loja X", cnpj: "11222333000181" }).expect(409);
    await request(app).get("/api/v1/lojistas/chaves").set(consumidor).expect(403);
    await request(app).get("/api/v1/medidas").set(loja).expect(403);
  });

  it("RNF05 - limita a 60 requisições por minuto por chave", async () => {
    const { chave } = await novoLojista();
    for (let i = 0; i < 60; i++) {
      await request(app).get("/api/v1/medidas/CA-AAAA-AAAA").set({ "x-api-key": chave.chave }).expect(404);
    }
    await request(app).get("/api/v1/medidas/CA-AAAA-AAAA").set({ "x-api-key": chave.chave }).expect(429);
  });

  it("US16 - documentação disponível em /api/docs", async () => {
    const r = await request(app).get("/api/docs/").expect(200);
    expect(r.text).toContain("swagger");
  });
});

describe("US04 - excluir conta", () => {
  it("exige EXCLUIR e apaga tudo; código antigo vira 404 e token deixa de valer", async () => {
    const consumidor = await novoConsumidor();
    await request(app).put("/api/v1/medidas").set(consumidor).send(MEDIDAS);
    const { body } = await request(app).post("/api/v1/codigos").set(consumidor);
    const { chave } = await novoLojista();
    await request(app).get(`/api/v1/medidas/${body.codigo.codigo}`).set({ "x-api-key": chave.chave }).expect(200);

    await request(app).delete("/api/v1/usuarios/me").set(consumidor).send({ confirmacao: "sim" }).expect(400);
    await request(app).delete("/api/v1/usuarios/me").set(consumidor).send({ confirmacao: "EXCLUIR" }).expect(204);

    await request(app).get(`/api/v1/medidas/${body.codigo.codigo}`).set({ "x-api-key": chave.chave }).expect(404);
    await request(app).get("/api/v1/me").set(consumidor).expect(401);
    await request(app).post("/api/v1/auth/entrar").send({ email: "ana@email.com", senha: "senha1234" }).expect(401);
  });
});
