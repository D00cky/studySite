function* contaAte(n) {
  for (let i = 1; i <= n; i++) {
    console.log("  gera", i);
    yield i;                       // pausa aqui até o próximo next()
  }
  console.log("  fim do gerador");
}
const g = contaAte(3);
console.log("criado, nada rodou");
console.log("next:", JSON.stringify(g.next()));
console.log("spread do resto:", [...g]);
console.log("de novo:", [...g], "(o gerador e de uma passada so)");

// Iterator helpers (Node 22+): lazy, puxam de uma fonte infinita só o necessário.
function* naturais() {
  let n = 0;
  while (true) yield n++;
}
console.log("quadrados pares:", naturais().filter((n) => n % 2 === 0).map((n) => n * n).take(4).toArray());

// Array.prototype.map é eager: processa tudo e cria um array inteiro antes do find.
let chamadas = 0;
[1, 2, 3, 4].map((x) => { chamadas++; return x; }).find((x) => x === 1);
console.log("map eager chamou:", chamadas, "vezes");

// Qualquer objeto com [Symbol.iterator] funciona em for...of e spread.
const faixa = {
  de: 1,
  ate: 3,
  *[Symbol.iterator]() { for (let i = this.de; i <= this.ate; i++) yield i; },
};
console.log("objeto iteravel:", [...faixa].join(","), "| de novo:", [...faixa].join(","));
