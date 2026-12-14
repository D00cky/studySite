import fs from "node:fs";

// `using` (Explicit Resource Management): chama [Symbol.dispose]() ao sair do bloco.
class Arquivo implements Disposable {
  fd: number;
  nome: string;
  constructor(nome: string) {
    this.nome = nome;
    this.fd = fs.openSync(`/tmp/${nome}`, "w");
    console.log("abre", nome);
  }
  escreve(s: string): void { fs.writeSync(this.fd, s); }
  [Symbol.dispose](): void {
    fs.closeSync(this.fd);
    console.log("fecha", this.nome);
  }
}

function copia(falhar: boolean): void {
  using a = new Arquivo("io-a.txt");
  using b = new Arquivo("io-b.txt");    // descartados na ordem inversa da declaração
  a.escreve("x");
  if (falhar) throw new Error("falhou no meio");
  b.escreve("y");
}

copia(false);
try {
  copia(true);
} catch (e) {
  if (e instanceof Error) console.log("catch depois dos dispose:", e.message);
}
// Sem `using`, esquecer o fechamento não dá erro: o tsc não rastreia recursos.
