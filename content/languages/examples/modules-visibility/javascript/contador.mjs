console.log("  [contador.mjs avaliado]");

let total = 0;                 // não exportado: privado do módulo
function dobra(x) { return x * 2; }

export let publico = 0;        // o import recebe um binding vivo, não uma cópia

export function inc() {
  total++;
  publico = dobra(total);
  return total;
}
