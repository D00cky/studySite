import type { Config } from "./contador.ts";   // import type: apagado, não gera import em runtime
import { Contador } from "./contador.ts";

console.log("main comecou");
const cfg: Config = { passo: 2 };
const c = new Contador(cfg);
c.inc();
console.log("inc():", c.inc());

// c.soTs não compila (private), mas o acesso por colchetes é uma saída aceita pelo tsc,
// e em runtime o campo é uma propriedade comum:
console.log("c['soTs']:", c["soTs"]);
console.log("Object.keys:", Object.keys(c).join(","), "| JSON:", JSON.stringify(c));
// #real não aparece em lugar nenhum: não é propriedade, é um slot privado da instância.
console.log("'#real' in c:", "#real" in c);

const outro = await import("./contador.ts");   // mesmo módulo, sem reavaliar
console.log("mesma classe:", outro.Contador === Contador);
