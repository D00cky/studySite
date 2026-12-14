// O Node remove os tipos (type stripping) e roda o JavaScript que sobra.
// A checagem foi do tsc, antes; em runtime não há tipo nenhum.
interface Porta { numero: number }

// `as` é uma afirmação para o compilador, não uma conversão.
const lido = JSON.parse('"8080"') as number;
console.log("typeof lido:", typeof lido, "| lido + 1:", lido + 1);
console.log("Number.isInteger(lido):", Number.isInteger(lido));

// O objeto não carrega o nome da interface: só as chaves.
const p: Porta = { numero: 80 };
console.log("chaves:", Object.keys(p).join(","), "| constructor:", p.constructor.name);

// As anotações viraram espaços: o texto da função não tem mais `: number`.
function soma(a: number, b: number): number { return a + b; }
console.log("soma.length:", soma.length, "| fonte tem ': number'?", soma.toString().includes(": number"));
