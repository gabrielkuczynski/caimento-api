/** US16 - documentação OpenAPI servida em /api/docs (com "Try it out"). */
const erro = (descricao: string, exemplo: string) => ({
  description: descricao,
  content: { "application/json": { schema: { $ref: "#/components/schemas/Erro" }, example: { erro: exemplo } } },
});

export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "Caimento API",
    version: "1.0.0",
    description:
      "API do **Caimento** para e-commerces.\n\n" +
      "O consumidor informa no checkout o seu **código Caimento** (ex.: `CA-7K2M-9QXA`) e a loja consulta as medidas " +
      "corporais dele para recomendar o tamanho certo. Nenhum dado pessoal (nome, e-mail) é exposto.\n\n" +
      "**Como integrar**\n" +
      "1. Cadastre sua loja no Portal do Desenvolvedor e gere uma chave de API.\n" +
      "2. Envie a chave no header `x-api-key` em todas as requisições.\n" +
      "3. Limite: 60 requisições por minuto por chave.\n\n" +
      "Clique em **Authorize**, cole sua chave e use **Try it out** para testar.",
  },
  servers: [{ url: "/api/v1" }],
  tags: [{ name: "Lojistas", description: "Consulta pública de medidas" }],
  components: {
    securitySchemes: { ApiKey: { type: "apiKey", in: "header", name: "x-api-key" } },
    schemas: {
      Erro: { type: "object", properties: { erro: { type: "string" } } },
      Medidas: {
        type: "object",
        properties: {
          codigo: { type: "string", example: "CA-7K2M-9QXA" },
          unidade: { type: "string", example: "cm" },
          medidas: {
            type: "object",
            properties: {
              busto: { type: "number", example: 92 },
              torax: { type: "number", example: 98 },
              cintura: { type: "number", example: 81 },
              quadril: { type: "number", example: 99 },
              coxa: { type: "number", example: 56 },
              calcado: { type: "integer", example: 41, description: "Numeração brasileira" },
            },
          },
          atualizadoEm: { type: "string", format: "date-time", example: "2026-11-16T10:24:00Z" },
        },
      },
    },
  },
  paths: {
    "/medidas/{codigo}": {
      get: {
        tags: ["Lojistas"],
        summary: "Consultar as medidas de um cliente pelo código Caimento",
        security: [{ ApiKey: [] }],
        parameters: [
          {
            name: "codigo",
            in: "path",
            required: true,
            schema: { type: "string", pattern: "^CA-[A-Z0-9]{4}-[A-Z0-9]{4}$" },
            example: "CA-7K2M-9QXA",
          },
        ],
        responses: {
          200: {
            description: "Medidas encontradas",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Medidas" } } },
          },
          401: erro("Chave de API inválida, revogada ou ausente", "Chave de API inválida ou revogada."),
          404: erro("Código inexistente ou revogado (ou o cliente excluiu as medidas)", "Código inexistente ou revogado."),
          429: erro("Limite de 60 requisições por minuto excedido", "Limite de 60 requisições por minuto excedido."),
        },
        "x-codeSamples": [
          {
            lang: "JavaScript",
            source:
              "const r = await fetch('https://SEU-DOMINIO/api/v1/medidas/CA-7K2M-9QXA', {\n  headers: { 'x-api-key': 'ca_live_...' }\n});\nconst dados = await r.json();",
          },
        ],
      },
    },
  },
};
