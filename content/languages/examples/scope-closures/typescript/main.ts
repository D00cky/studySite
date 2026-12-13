// Closures de JS com tipos: o estado fica escondido no ambiente da função.
function contador(): { inc: () => number; atual: () => number } {
  let n = 0;
  return { inc: () => ++n, atual: () => n };
}
const c = contador();
c.inc();
c.inc();
console.log("atual:", c.atual(), "| 'n' in c:", "n" in c);

// `this` não é capturado por métodos comuns: depende de como a função é chamada.
class Botao {
  cliques = 0;
  metodo() { return ++this.cliques; }
  arrow = () => ++this.cliques;   // arrow captura o `this` da criação (closure)
}
const b = new Botao();
const solto = b.metodo;           // o tsc aceita; em runtime `this` vira undefined
try {
  solto();
} catch (e) {
  if (e instanceof TypeError) console.log("metodo solto:", e.name);
}
const arrowSolta = b.arrow;
arrowSolta();
arrowSolta();
console.log("arrow solta: cliques =", b.cliques);

// Estreitamento dentro de closure: como `nome` não é reatribuído depois do if,
// o tsc mantém o tipo string dentro da arrow (sem isso, seria string | undefined).
function saudacao(nome: string | undefined): () => string {
  if (nome === undefined) return () => "anonimo";
  return () => nome.toUpperCase();
}
console.log("saudacao:", saudacao(undefined)(), saudacao("ana")());
