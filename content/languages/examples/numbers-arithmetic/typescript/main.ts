// Em runtime são os números do JS; o tipo `number` não separa inteiro de double.
const metade: number = 7 / 2;
console.log("7 / 2:", metade, "| inteiro?", Number.isInteger(metade));

// O tsc recusa `"5" * 2` (TS2362) e `1n + 1` (TS2365),
// mas aceita `+` com string, porque o resultado é uma string:
const rotulo = "porta " + 80;
console.log(rotulo, "| typeof:", typeof rotulo);

// Dado de fora (JSON) tipado como number pode ser string em runtime.
const cfg = JSON.parse('{"porta": "8080"}') as { porta: number };
console.log("cfg.porta + 1 =", cfg.porta + 1);
console.log("Number(cfg.porta) + 1 =", Number(cfg.porta) + 1);

// bigint é outro tipo: converter para number é explícito e pode perder precisão.
const grande: bigint = 2n ** 53n + 1n;
console.log("bigint:", grande.toString(), "| Number(grande):", Number(grande));

// Divisão inteira precisa ser escrita; Math.trunc arredonda para zero, Math.floor para baixo.
const divTrunc = (a: number, b: number): number => Math.trunc(a / b);
const divFloor = (a: number, b: number): number => Math.floor(a / b);
console.log("trunc(-7/2):", divTrunc(-7, 2), "| floor(-7/2):", divFloor(-7, 2));
