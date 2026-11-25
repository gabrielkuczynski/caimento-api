/**
 * Camada de persistência no formato de documentos (igual ao Cloud Firestore).
 * Existem duas implementações:
 *  - FirestoreStore: usada quando as credenciais do Firebase estão configuradas;
 *  - JsonStore: modo local (memória + arquivo JSON), usado em desenvolvimento e nos testes.
 */
export type Doc = Record<string, unknown>;
export type DocComId<T> = T & { id: string };

export type Colecao =
  | "usuarios"
  | "medidas"
  | "codigosAcesso"
  | "consultas"
  | "lojistas"
  | "chavesApi"
  | "credenciaisLocais";

export interface Store {
  get<T extends Doc>(colecao: Colecao, id: string): Promise<T | null>;
  set<T extends Doc>(colecao: Colecao, id: string, dados: T): Promise<void>;
  update(colecao: Colecao, id: string, dados: Doc): Promise<void>;
  add<T extends Doc>(colecao: Colecao, dados: T): Promise<string>;
  delete(colecao: Colecao, id: string): Promise<void>;
  where<T extends Doc>(colecao: Colecao, campo: string, valor: unknown): Promise<DocComId<T>[]>;
}
