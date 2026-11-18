# FitCode - API

API REST do **FitCode**, sistema de medidas pessoais (Tema 2 da Disciplina Integradora de Desenvolvimento de Projetos - PUCRS Online).

Atende o site do consumidor ([`fitcode-web`](../fitcode-web)) e os e-commerces integrados, que consultam as medidas de um cliente a partir do código FitCode.

## Tecnologias

- Node.js 20 + Express + TypeScript
- Firebase Admin SDK (Cloud Firestore + Authentication)
- Zod (validação) e Swagger/OpenAPI (documentação em `/api/docs`)
- Deploy no Render

## Arquitetura

Camadas: `routes`, `controllers`, `services` e `repositories` (Firestore).

```
src/
├── routes/        # Definição dos endpoints
├── controllers/   # Recebem a requisição e devolvem a resposta
├── services/      # Regras de negócio (geração de código, validação de medidas)
├── repositories/  # Acesso ao Firestore
├── middlewares/   # Autenticação (token Firebase / x-api-key) e rate limit
└── config/        # Configuração do Firebase
```

## Endpoint principal para lojistas

```http
GET /api/v1/medidas/FC-7K2M-9QXA
x-api-key: fc_live_...
```

```json
{
  "codigo": "FC-7K2M-9QXA",
  "unidade": "cm",
  "medidas": { "busto": 92, "torax": 98, "cintura": 81, "quadril": 99, "coxa": 56, "calcado": 41 },
  "atualizadoEm": "2026-11-16T10:24:00Z"
}
```

| Status | Significado |
|---|---|
| 200 | Medidas encontradas |
| 401 | Chave de API inválida ou ausente |
| 404 | Código inexistente ou revogado |
| 429 | Limite de 60 requisições/min excedido |

## Modelagem do banco

![Modelagem do banco](docs/modelagem-banco.png)

---
Autor: Gabriel Tarnowski Kuczynski - Análise e Desenvolvimento de Sistemas
