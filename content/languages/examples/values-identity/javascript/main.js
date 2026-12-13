// Primitivos (number, string, boolean, bigint...) comparam por valor.
console.log("'abc' === 'abc':", "abc" === "abc");

// Objetos (inclui arrays e funções) comparam por identidade.
const p1 = { x: 1, y: 2 };
const p2 = { x: 1, y: 2 };
const p3 = p1;
console.log("p1 === p2:", p1 === p2);
console.log("p1 === p3:", p1 === p3);
console.log("[1] === [1]:", [1] === [1]);

// === tem duas exceções numéricas; Object.is (SameValue) não tem.
console.log("NaN === NaN:", NaN === NaN);
console.log("Object.is(NaN, NaN):", Object.is(NaN, NaN));
console.log("0 === -0:", 0 === -0);
console.log("Object.is(0, -0):", Object.is(0, -0));

// == converte tipos antes de comparar.
console.log("'1' == 1:", "1" == 1);
console.log("null == undefined:", null == undefined);

// Comparar por valor exige código seu (ou uma biblioteca).
const mesmoPonto = (a, b) => a.x === b.x && a.y === b.y;
console.log("mesmoPonto(p1, p2):", mesmoPonto(p1, p2));
