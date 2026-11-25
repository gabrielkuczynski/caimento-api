import type { Auth } from "firebase-admin/auth";
import { verificarJwt } from "../lib/crypto.js";
import type { Store } from "../repositories/store.js";
import type { UsuarioAutenticado } from "../domain/types.js";

/** Abstração da autenticação: Firebase Authentication ou tokens próprios (modo local). */
export interface AuthProvider {
  modo: "firebase" | "local";
  verificarToken(token: string): Promise<UsuarioAutenticado | null>;
  excluirUsuario(uid: string): Promise<void>;
}

export class FirebaseAuthProvider implements AuthProvider {
  modo = "firebase" as const;
  constructor(private readonly auth: Auth) {}

  async verificarToken(token: string) {
    try {
      const decoded = await this.auth.verifyIdToken(token, true);
      return { uid: decoded.uid, email: decoded.email ?? "" };
    } catch {
      return null;
    }
  }

  async excluirUsuario(uid: string) {
    await this.auth.deleteUser(uid).catch(() => undefined);
  }
}

export class LocalAuthProvider implements AuthProvider {
  modo = "local" as const;
  constructor(
    private readonly store: Store,
    private readonly segredo: string,
  ) {}

  async verificarToken(token: string) {
    const payload = verificarJwt(token, this.segredo);
    if (!payload || typeof payload.sub !== "string") return null;
    // Conta excluída => token deixa de valer imediatamente.
    const cred = await this.store.get("credenciaisLocais", payload.sub);
    if (!cred) return null;
    return { uid: payload.sub, email: String(payload.email ?? "") };
  }

  async excluirUsuario(uid: string) {
    await this.store.delete("credenciaisLocais", uid);
  }
}
