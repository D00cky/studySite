// Array JS é uma lista dinâmica (um objeto com chaves numéricas e length).
const a = [1, 2, 3];
a.push(4);
a[6] = 7; // cria "buracos" nos índices 4 e 5
console.log("length:", a.length, "| 4 in a:", 4 in a, "| a[4]:", a[4]);

// length é gravável: diminuir apaga elementos.
a.length = 2;
console.log("apos length = 2:", a);

// sort sem comparador ordena como string e muta o próprio array.
const nums = [10, 9, 1];
const ordenado = nums.sort();
console.log("sort():", nums, "| mesmo array:", ordenado === nums);
console.log("toSorted((x, y) => x - y):", [10, 9, 1].toSorted((x, y) => x - y));

// const não congela; Object.freeze congela só o primeiro nível.
const cfg = Object.freeze({ portas: [80] });
cfg.portas.push(443);
console.log("freeze raso:", cfg.portas);

// Typed arrays: tamanho fixo e tipo fixo; valores são convertidos (aqui, módulo 256).
const bytes = new Uint8Array(2);
bytes[0] = 256 + 5;
bytes[5] = 1; // fora do tamanho: ignorado em silêncio
console.log("Uint8Array:", Array.from(bytes), "| length:", bytes.length);
