// Mesma semântica de execução do JS: objetos são passados por referência copiada.
type Conta = { saldo: number };

// Readonly<T> é só uma promessa do compilador: esta função não pode
// escrever em c.saldo, mas o objeto continua mutável por outros aliases.
function leitor(c: Readonly<Conta>): () => number {
  return () => c.saldo;
}

const conta: Conta = { saldo: 100 };
const leSaldo = leitor(conta);
conta.saldo = 0; // alias mutável altera o mesmo objeto
console.log("visto pela view readonly:", leSaldo());

// Atribuir um valor readonly a um tipo mutável é aceito pelo compilador.
const congelada: Readonly<Conta> = { saldo: 10 };
const mutavel: Conta = congelada; // sem erro: readonly não é checado aqui
mutavel.saldo = 11;
console.log("congelada.saldo:", congelada.saldo);

// Object.freeze age na execução, mas é raso. (Atribuir direto falharia em
// silêncio em sloppy mode e lançaria TypeError em strict; Reflect.set só
// devolve false, nos dois modos.)
const real = Object.freeze({ saldo: 5, hist: [1] });
console.log("Reflect.set em objeto congelado:", Reflect.set(real, "saldo", 6));
console.log("real.saldo:", real.saldo);
real.hist.push(2); // o array interno não foi congelado
console.log("real.hist:", real.hist.join(","));
