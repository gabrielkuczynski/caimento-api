export interface Env {
  port: number;
  webUrl: string;
  jwtSecret: string;
  dataFile: string | null;
  firebase: { projectId: string; clientEmail: string; privateKey: string } | null;
}

export function lerEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const projectId = source.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = source.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = source.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();

  return {
    port: Number(source.PORT ?? 3333),
    webUrl: source.WEB_URL ?? "http://localhost:5173",
    jwtSecret: source.JWT_SECRET ?? "caimento-dev-secret",
    dataFile: source.DATA_FILE ?? "data/db.json",
    firebase: projectId && clientEmail && privateKey ? { projectId, clientEmail, privateKey } : null,
  };
}
