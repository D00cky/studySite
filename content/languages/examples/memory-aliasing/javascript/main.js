// JS passa tudo por valor; para objetos, o valor é uma referência ("call by sharing").
function muta(obj) { obj.x = 99; }
function reatribui(obj) { obj = { x: -1 }; }

const a = { x: 1, interno: { y: 2 } };
muta(a);
console.log("apos muta: a.x =", a.x);
reatribui(a);
console.log("apos reatribui: a.x =", a.x);

// const impede reatribuir o nome, não mutar o objeto.
const b = a;
b.x = 5;
console.log("b === a:", b === a, "| a.x =", a.x);

// Spread copia só o primeiro nível: o objeto interno continua compartilhado.
const rasa = { ...a };
rasa.x = 0;
rasa.interno.y = 42;
console.log("a.x =", a.x, "| a.interno.y =", a.interno.y);

// structuredClone copia em profundidade.
const funda = structuredClone(a);
funda.interno.y = 7;
console.log("a.interno.y =", a.interno.y, "| funda.interno.y =", funda.interno.y);

// Strings são primitivos imutáveis: "mudar" cria outro valor.
let s = "abc";
const t = s;
s += "d";
console.log("s =", s, "| t =", t);
