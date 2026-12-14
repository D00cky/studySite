// O tipo pertence ao valor, não à variável; a checagem acontece na hora da operação.
let v = 42;
console.log("typeof:", typeof v);
v = "quarenta e dois";
console.log("typeof depois:", typeof v);

// Toda função é "genérica": funciona com qualquer valor que tenha o que ela usa.
function maior(xs) {
  return xs.reduce((m, x) => (x > m ? x : m));
}
console.log("maior:", maior([3, 9, 4]), "|", maior(["b", "a"]));
// Misturar tipos não dá erro: > converte e o resultado é uma string.
console.log("maior([10, 9, '100']):", JSON.stringify(maior([10, 9, "100"])));

// typeof tem respostas históricas que enganam.
console.log("typeof null:", typeof null, "| typeof []:", typeof [], "| Array.isArray([]):", Array.isArray([]));

// O erro de tipo só aparece se e quando a operação acontece.
function area(c) {
  return Math.round(Math.PI * c.raio ** 2);
}
console.log("area({raio: 1}):", area({ raio: 1 }), "| area({}):", area({}));
try {
  area(undefined);
} catch (e) {
  console.log("area(undefined):", e.name);
}
