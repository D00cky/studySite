// readonly em arrays/tuplas é só tipo: o objeto na execução é um Array comum.
const portas: readonly number[] = [80, 443];
// portas.push(8080) não compila. Uma asserção de tipo passa por cima:
(portas as number[]).push(8080);
console.log("portas:", portas.join(","));

// Tupla: tamanho e tipo por posição, checados só na compilação.
const par: [string, number] = ["http", 80];
console.log("par:", par[0], par[1], "| Array.isArray:", Array.isArray(par));

// Sem `noUncheckedIndexedAccess`, v[i] tem tipo number mesmo fora dos limites.
const v: number[] = [1, 2, 3];
const x: number = v[10]; // o tipo diz number; o valor é undefined
console.log("v[10]:", x, "| x + 1:", x + 1);

// Map preserva a ordem de inserção e compara chaves por identidade (SameValueZero).
const m = new Map<object, string>();
const chave = { id: 1 };
m.set(chave, "a");
m.set({ id: 1 }, "b"); // outro objeto, outra chave
console.log("Map size:", m.size, "| get(chave):", m.get(chave));

// ReadonlyMap também é só a visão do tipo.
const visao: ReadonlyMap<object, string> = m;
m.clear();
console.log("visao.size apos m.clear():", visao.size);
