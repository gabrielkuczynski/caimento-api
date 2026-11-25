import type { Firestore } from "firebase-admin/firestore";
import type { Colecao, Doc, DocComId, Store } from "./store.js";

/** Store de produção: Cloud Firestore via Firebase Admin SDK. */
export class FirestoreStore implements Store {
  constructor(private readonly db: Firestore) {}

  async get<T extends Doc>(colecao: Colecao, id: string) {
    const snap = await this.db.collection(colecao).doc(id).get();
    return snap.exists ? (snap.data() as T) : null;
  }

  async set<T extends Doc>(colecao: Colecao, id: string, dados: T) {
    await this.db.collection(colecao).doc(id).set(dados);
  }

  async update(colecao: Colecao, id: string, dados: Doc) {
    await this.db.collection(colecao).doc(id).update(dados);
  }

  async add<T extends Doc>(colecao: Colecao, dados: T) {
    const ref = await this.db.collection(colecao).add(dados);
    return ref.id;
  }

  async delete(colecao: Colecao, id: string) {
    await this.db.collection(colecao).doc(id).delete();
  }

  async where<T extends Doc>(colecao: Colecao, campo: string, valor: unknown) {
    const snap = await this.db.collection(colecao).where(campo, "==", valor).get();
    return snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }) as DocComId<T>);
  }
}
