// Tipagem estrutural: vale a forma, não o nome do tipo.
interface Ponto { x: number; y: number }
interface Vetor { x: number; y: number }
const v: Vetor = { x: 1, y: 2 };
const p: Ponto = v;               // aceito: mesma forma

// Genérico com restrição: checado pelo tsc e apagado antes de rodar.
function maior<T extends number | string>(xs: T[]): T {
  return xs.reduce((m, x) => (x > m ? x : m));
}
console.log("maior:", maior([3, 9, 4]), "|", maior(["b", "a"]));
// maior([10, 9, "100"]) também compila: T vira number | string, e o resultado é string.
console.log("misturado:", JSON.stringify(maior([10, 9, "100"])));

// Em runtime não existe T nem Ponto: validar dado externo exige checar valores.
function ehPonto(x: unknown): x is Ponto {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return typeof o.x === "number" && typeof o.y === "number";
}
const entrada: unknown = JSON.parse('{"x": 1, "y": "2"}');
console.log("ehPonto(entrada):", ehPonto(entrada), "| ehPonto(p):", ehPonto(p));

// any desliga a checagem e se espalha: o erro volta a ser de runtime.
const solto: any = "texto";
const n: number = solto;          // aceito sem aviso
console.log("n declarado number, typeof n:", typeof n);
