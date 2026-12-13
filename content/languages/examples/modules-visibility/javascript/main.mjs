// Imports estáticos são ligados e avaliados ANTES do corpo deste módulo.
import { inc, publico } from "./contador.mjs";
import * as ns from "./contador.mjs";

console.log("main comecou");
inc();
inc();
console.log("publico (binding vivo):", publico);
console.log("ns.total:", ns.total, "| ns.dobra:", ns.dobra);
console.log("exportados:", Object.keys(ns).join(","));

try {
  publico = 1;                 // binding importado é só leitura
} catch (e) {
  console.log("atribuir ao import:", e.name);
}
try {
  ns.publico = 1;              // o namespace também é só leitura (e o código de módulo é strict)
} catch (e) {
  console.log("atribuir no namespace:", e.name);
}

// O módulo é avaliado uma vez e fica em cache: o import dinâmico devolve o mesmo.
const outra = await import("./contador.mjs");
console.log("mesmo modulo:", outra === ns, "| inc():", outra.inc());
