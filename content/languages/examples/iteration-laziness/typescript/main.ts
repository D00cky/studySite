// Generator<Y, R, N>: tipo de cada yield, do return e do valor enviado por next().
function* ids(prefixo: string): Generator<string, number, undefined> {
  let n = 0;
  while (n < 3) yield `${prefixo}-${n++}`;
  return n;                        // o retorno só aparece com done: true
}
const it = ids("u");
let r = it.next();
while (!r.done) {                  // r.value só é string depois de checar done
  console.log("valor:", r.value.toUpperCase());
  r = it.next();
}
console.log("retorno + 1:", r.value + 1);
console.log("spread descarta o retorno:", [...ids("x")].join(","));

// Pipeline lazy com generators genéricos: cada elemento atravessa tudo antes do próximo.
function* mapeia<T, U>(xs: Iterable<T>, f: (x: T) => U): Generator<U> {
  for (const x of xs) yield f(x);
}
function* pega<T>(xs: Iterable<T>, n: number): Generator<T> {
  if (n <= 0) return;
  for (const x of xs) { yield x; if (--n === 0) return; }
}
const lidos: number[] = [];
const res = [...pega(mapeia([1, 2, 3, 4, 5], (x) => { lidos.push(x); return x * 10; }), 2)];
console.log("resultado:", res.join(","), "| elementos lidos:", lidos.join(","));

// Sair cedo do for...of chama return() no gerador, e o finally dele roda.
function* comLimpeza(): Generator<number> {
  try { yield 1; yield 2; } finally { console.log("finally do gerador"); }
}
for (const v of comLimpeza()) { console.log("primeiro:", v); break; }
