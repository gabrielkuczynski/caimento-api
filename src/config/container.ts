import type { Env } from "./env.js";
import { FirebaseAuthProvider, LocalAuthProvider, type AuthProvider } from "./auth.js";
import type { Store } from "../repositories/store.js";
import { JsonStore } from "../repositories/jsonStore.js";
import { FirestoreStore } from "../repositories/firestoreStore.js";

export interface Contexto {
  env: Env;
  store: Store;
  auth: AuthProvider;
}

/** Monta as dependências: Firebase quando há credenciais, senão modo local. */
export async function criarContexto(env: Env): Promise<Contexto> {
  if (env.firebase) {
    const { initializeApp, cert } = await import("firebase-admin/app");
    const { getFirestore } = await import("firebase-admin/firestore");
    const { getAuth } = await import("firebase-admin/auth");
    const app = initializeApp({ credential: cert(env.firebase), projectId: env.firebase.projectId });
    return { env, store: new FirestoreStore(getFirestore(app)), auth: new FirebaseAuthProvider(getAuth(app)) };
  }
  const store = new JsonStore(env.dataFile);
  return { env, store, auth: new LocalAuthProvider(store, env.jwtSecret) };
}
