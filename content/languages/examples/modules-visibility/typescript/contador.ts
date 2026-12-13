console.log("  [contador.ts avaliado]");

export interface Config { passo: number }   // só tipo: some na remoção de tipos

export class Contador {
  private soTs = 0;     // private do TypeScript: só o tsc verifica
  #real = 0;            // campo privado do JavaScript: o runtime impede o acesso
  passo: number;
  constructor(cfg: Config) { this.passo = cfg.passo; }
  inc(): number {
    this.soTs += this.passo;
    this.#real += this.passo;
    return this.#real;
  }
}
