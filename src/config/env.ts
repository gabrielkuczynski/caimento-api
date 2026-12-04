function stripAspas(valor: string | undefined): string | undefined {
  const v = valor?.trim();
  if (v && v.length >= 2 && (v[0] === '"' || v[0] === "'") && v.at(-1) === v[0]) return v.slice(1, -1).trim();
  return v;
}

export interface Env {
  port: number;
  webUrl: string;
  jwtSecret: string;
  dataFile: string | null;
  firebase: { projectId: string; clientEmail: string; privateKey: string } | null;
}

/**
 * Aceita a chave privada do jeito que ela costuma ser colada em painéis de deploy:
 * com ou sem aspas em volta, com "\n" escrito ou com quebras de linha reais (inclusive \r\n).
 */
export function normalizarChavePrivada(valor: string | undefined): string | undefined {
  if (!valor) return undefined;
  let chave = valor.trim();
  if (chave.length >= 2 && (chave[0] === '"' || chave[0] === "'") && chave.at(-1) === chave[0]) {
    chave = chave.slice(1, -1);
  }
  chave = chave.replace(/\\r/g, "").replace(/\\n/g, "\n").replace(/\r/g, "").trim();
  return chave ? `${chave}\n` : undefined;
}

export function lerEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const projectId = stripAspas(source.FIREBASE_PROJECT_ID);
  const clientEmail = stripAspas(source.FIREBASE_CLIENT_EMAIL);
  const privateKey = normalizarChavePrivada(source.FIREBASE_PRIVATE_KEY);

  return {
    port: Number(source.PORT ?? 3333),
    webUrl: source.WEB_URL ?? "http://localhost:5173",
    jwtSecret: source.JWT_SECRET ?? "caimento-dev-secret",
    dataFile: source.DATA_FILE ?? "data/db.json",
    firebase: projectId && clientEmail && privateKey ? { projectId, clientEmail, privateKey } : null,
  };
}
