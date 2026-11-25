import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

// Sem caracteres ambíguos (0/O, 1/I/L) para o consumidor ditar o código sem erro.
const ALFABETO_CODIGO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function gerarCodigoAcesso(): string {
  const bloco = () => Array.from({ length: 4 }, () => ALFABETO_CODIGO[randomInt(ALFABETO_CODIGO.length)]).join("");
  return `CA-${bloco()}-${bloco()}`;
}

export const FORMATO_CODIGO = /^CA-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/;

export function sha256(valor: string): string {
  return createHash("sha256").update(valor).digest("hex");
}

/** Gera uma chave de API. Apenas o hash é salvo; a chave completa é exibida uma única vez. */
export function gerarChaveApi() {
  const chave = `ca_live_${randomBytes(24).toString("hex")}`;
  return { chave, prefixo: chave.slice(0, 12), hash: sha256(chave) };
}

export function gerarTokenAleatorio(): string {
  return randomBytes(32).toString("hex");
}

// ---- Senhas (somente modo local; no modo Firebase quem guarda a senha é o Firebase Auth) ----

export function hashSenha(senha: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(senha, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function conferirSenha(senha: string, armazenado: string): boolean {
  const [salt, hash] = armazenado.split(":");
  if (!salt || !hash) return false;
  const calculado = scryptSync(senha, salt, 64);
  return timingSafeEqual(calculado, Buffer.from(hash, "hex"));
}

// ---- JWT HS256 (somente modo local) ----

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

export function assinarJwt(payload: Record<string, unknown>, segredo: string, expiraEmSeg = 60 * 60 * 8): string {
  const agora = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const corpo = b64url(JSON.stringify({ ...payload, iat: agora, exp: agora + expiraEmSeg }));
  const assinatura = createHmac("sha256", segredo).update(`${header}.${corpo}`).digest("base64url");
  return `${header}.${corpo}.${assinatura}`;
}

export function verificarJwt(token: string, segredo: string): Record<string, unknown> | null {
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  const [header, corpo, assinatura] = partes;
  const esperada = createHmac("sha256", segredo).update(`${header}.${corpo}`).digest();
  const recebida = Buffer.from(assinatura, "base64url");
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;
  try {
    const payload = JSON.parse(Buffer.from(corpo, "base64url").toString("utf8"));
    if (typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
