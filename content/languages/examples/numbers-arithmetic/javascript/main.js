// Number é sempre double IEEE 754; BigInt é um tipo separado.
console.log("7/2 =", 7 / 2, "| Math.trunc(-7/2) =", Math.trunc(-7 / 2), "| Math.floor(-7/2) =", Math.floor(-7 / 2));
console.log("-7 % 2 =", -7 % 2);

// Inteiros só são exatos até 2^53.
console.log("2**53 + 1 === 2**53:", 2 ** 53 + 1 === 2 ** 53);
console.log("0.1 + 0.2 =", 0.1 + 0.2);
console.log("1/0 =", 1 / 0, "| 0/0 =", 0 / 0);

// Operadores bitwise convertem para int32 antes da conta.
console.log("2**31 | 0 =", 2 ** 31 | 0, "| 7.9 | 0 =", 7.9 | 0);

// Coerção: + com string concatena; -, * e / convertem para número.
console.log('"5" + 2 =', "5" + 2, '| "5" * 2 =', "5" * 2, '| "5" - "2" =', "5" - "2");
console.log("true + true =", true + true, '| "abc" * 2 =', "abc" * 2);

// BigInt: precisão arbitrária, divisão que trunca, e nada de misturar com Number.
console.log("2n ** 64n =", (2n ** 64n).toString(), "| 7n / 2n =", (7n / 2n).toString());
try {
  console.log(1n + 1);
} catch (e) {
  console.log("1n + 1:", e.name);
}
