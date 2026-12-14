interface Forma { area(): number }
class Ret implements Forma {
  a: number;
  b: number;
  constructor(a: number, b: number) { this.a = a; this.b = b; }
  area(): number { return this.a * this.b; }
}
// Sem `implements`: o literal é uma Forma porque tem a forma certa (tipagem estrutural).
const formas: Forma[] = [new Ret(2, 3), { area: () => 7 }];
console.log("soma:", formas.reduce((s, f) => s + f.area(), 0));
// Interfaces somem em runtime: instanceof só existe para classes.
console.log("instanceof Ret:", formas.map((f) => f instanceof Ret).join(","));

// União discriminada: dispatch por um switch no campo `tipo`, checado pelo tsc.
type Figura = { tipo: "circulo"; r: number } | { tipo: "quadrado"; lado: number };
function area(f: Figura): number {
  switch (f.tipo) {
    case "circulo": return Math.round(Math.PI * f.r ** 2);
    case "quadrado": return f.lado ** 2;
    default: {
      const nunca: never = f;     // se faltar um caso, esta linha não compila
      return nunca;
    }
  }
}
console.log("areas:", area({ tipo: "circulo", r: 1 }), area({ tipo: "quadrado", lado: 2 }));

// Classes também são comparadas pela forma: o tsc aceita, o instanceof discorda.
class Impostor { a = 0; b = 0; area() { return 42; } }
const r: Ret = new Impostor();
console.log("r: Ret, mas instanceof Ret:", r instanceof Ret, "| r.area():", r.area());
