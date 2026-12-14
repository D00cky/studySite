// O motor faz o parse do código inteiro antes de executar a primeira linha dele.
// Erro de sintaxe impede tudo; erro de referência só aparece quando a linha roda.

// Declarações de função são criadas antes da execução (hoisting).
console.log("1 dobro(4) antes da declaracao:", dobro(4));
function dobro(n) { return n * 2; }

// new Function faz parse e compila o texto, sem executá-lo.
const quebrado = 'console.log("nunca roda"); )';
try {
  new Function(quebrado);
} catch (e) {
  console.log("2 parse falhou e nada rodou:", e.name);
}

const valido = 'console.log("3 primeira linha rodou"); naoExiste();';
const f = new Function(valido);
console.log("3 parse ok, ainda nao executou");
try {
  f();
} catch (e) {
  console.log("3 falhou so ao executar:", e.name);
}

// O motor compila sob demanda: o corpo de uma função só roda quando ela é chamada.
function nuncaChamada() { return variavelInexistente; }
console.log("4 funcao com nome inexistente definida:", typeof nuncaChamada);
