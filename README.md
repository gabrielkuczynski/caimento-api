# Caimento - API

API REST do **Caimento**, sistema de medidas pessoais (Tema 2 da Disciplina Integradora de Desenvolvimento de Projetos - PUCRS Online).

Atende o site do consumidor ([`caimento-web`](https://github.com/gabrielkuczynski/caimento-web)) e os e-commerces integrados, que consultam as medidas de um cliente a partir do código Caimento.

## Tecnologias

- Node.js 20+ com Express e TypeScript
- Firebase Admin SDK (Cloud Firestore + Authentication)
- Zod (validação) e Swagger/OpenAPI (documentação em `/api/docs`)
- express-rate-limit (60 requisições/min por chave de API)
- Vitest + Supertest (testes) e GitHub Actions (CI)
- Deploy no Render (`render.yaml`)

## Como rodar

```bash
npm install
cp .env.example .env     # opcional: preencha o Firebase
npm run dev              # http://localhost:3333  |  docs: http://localhost:3333/api/docs
```

| Script | O que faz |
|---|---|
| `npm run dev` | servidor com recarga automática |
| `npm run build` | compila o TypeScript para `dist/` |
| `npm start` | executa o build (`node dist/server.js`) |
| `npm test` | testes unitários e de integração |
| `npm run seed` | cria um consumidor e uma loja de demonstração (somente modo local) |

### Modos de dados

| Modo | Quando | Autenticação | Banco |
|---|---|---|---|
| **Firebase** | `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` e `FIREBASE_PRIVATE_KEY` preenchidos | Firebase Authentication (ID token) | Cloud Firestore |
| **Local** | variáveis do Firebase vazias | rotas `/auth/*` com JWT próprio e senha com scrypt | arquivo `data/db.json` |

O modo local permite rodar e testar o projeto sem nenhuma conta externa. As regras de negócio são as mesmas, porque os dois modos implementam a mesma interface `Store`.

## Arquitetura

```
src/
├── routes/        # Endpoints e middlewares de cada rota
├── controllers/   # Validação da entrada (Zod) e resposta HTTP
├── services/      # Regras de negócio (medidas, código, chaves, consulta pública)
├── repositories/  # Store: FirestoreStore (produção) e JsonStore (local/testes)
├── middlewares/   # Autenticação, perfil (consumidor/lojista), rate limit e erros
├── config/        # Variáveis de ambiente, Firebase e injeção de dependências
├── docs/          # Especificação OpenAPI
└── lib/           # Criptografia (código, chave, hash) e validadores
```

## Endpoints

| Método | Rota | Acesso | User Story |
|---|---|---|---|
| POST | `/auth/registrar`, `/auth/entrar` | público (modo local) | US01, US02 |
| POST | `/auth/esqueci-senha`, `/auth/redefinir-senha` | público (modo local) | US03 |
| GET | `/me` | logado | identifica consumidor/lojista |
| POST | `/usuarios` | logado | US01 |
| DELETE | `/usuarios/me` | consumidor | US04 |
| GET / PUT / DELETE | `/medidas` | consumidor | US05-US08 |
| GET | `/codigos/atual` | consumidor | US10 |
| POST | `/codigos`, `/codigos/regenerar` | consumidor | US09, US11 |
| GET | `/consultas` | consumidor | US12 |
| POST | `/lojistas` | logado | US13 |
| GET / POST / DELETE | `/lojistas/chaves[/:id]` | lojista | US14 |
| GET | `/medidas/{codigo}` | header `x-api-key` | US15 |
| GET | `/api/docs` | público | US16 |

Todas as rotas usam o prefixo `/api/v1` (exceto a documentação).

## Endpoint principal para lojistas

```http
GET /api/v1/medidas/CA-7K2M-9QXA
x-api-key: ca_live_...
```

```json
{
  "codigo": "CA-7K2M-9QXA",
  "unidade": "cm",
  "medidas": { "busto": 92, "torax": 98, "cintura": 81, "quadril": 99, "coxa": 56, "calcado": 41 },
  "atualizadoEm": "2026-11-16T10:24:00Z"
}
```

| Status | Significado |
|---|---|
| 200 | Medidas encontradas |
| 401 | Chave de API inválida, revogada ou ausente |
| 404 | Código inexistente ou revogado |
| 429 | Limite de 60 requisições/min excedido |

## Segurança e LGPD

- Senhas ficam no Firebase Authentication (modo local: scrypt com salt).
- Chaves de API são salvas apenas como hash SHA-256; a chave completa aparece uma única vez.
- A consulta pública devolve só as medidas, nunca nome ou e-mail.
- Toda consulta fica registrada no histórico do consumidor.
- `firestore.rules` bloqueia o acesso direto ao banco: só a API (Admin SDK) lê e grava.
- A exclusão da conta apaga perfil, medidas, códigos, histórico e credencial.

## Modelagem do banco

![Modelagem do banco](docs/modelagem-banco.png)

---
Autor: Gabriel Tarnowski Kuczynski - Análise e Desenvolvimento de Sistemas
