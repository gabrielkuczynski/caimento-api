import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import type { Colecao, Doc, DocComId, Store } from "./store.js";

type Banco = Partial<Record<Colecao, Record<string, Doc>>>;

/** Store local: mantém os dados em memória e, se houver arquivo, persiste em JSON a cada escrita. */
export class JsonStore implements Store {
  private banco: Banco = {};

  constructor(private readonly arquivo: string | null = null) {
    if (arquivo && existsSync(arquivo)) {
      this.banco = JSON.parse(readFileSync(arquivo, "utf8"));
    }
  }

  private colecao(nome: Colecao) {
    return (this.banco[nome] ??= {});
  }

  private salvar() {
    if (!this.arquivo) return;
    mkdirSync(dirname(this.arquivo), { recursive: true });
    const tmp = `${this.arquivo}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.banco, null, 2));
    renameSync(tmp, this.arquivo);
  }

  async get<T extends Doc>(colecao: Colecao, id: string) {
    const doc = this.colecao(colecao)[id];
    return doc ? (structuredClone(doc) as T) : null;
  }

  async set<T extends Doc>(colecao: Colecao, id: string, dados: T) {
    this.colecao(colecao)[id] = structuredClone(dados);
    this.salvar();
  }

  async update(colecao: Colecao, id: string, dados: Doc) {
    const atual = this.colecao(colecao)[id];
    if (!atual) throw new Error(`Documento ${colecao}/${id} não existe.`);
    this.colecao(colecao)[id] = { ...atual, ...structuredClone(dados) };
    this.salvar();
  }

  async add<T extends Doc>(colecao: Colecao, dados: T) {
    const id = randomUUID().replace(/-/g, "").slice(0, 20);
    await this.set(colecao, id, dados);
    return id;
  }

  async delete(colecao: Colecao, id: string) {
    delete this.colecao(colecao)[id];
    this.salvar();
  }

  async where<T extends Doc>(colecao: Colecao, campo: string, valor: unknown) {
    return Object.entries(this.colecao(colecao))
      .filter(([, doc]) => doc[campo] === valor)
      .map(([id, doc]) => ({ ...(structuredClone(doc) as T), id }) as DocComId<T>);
  }
}
