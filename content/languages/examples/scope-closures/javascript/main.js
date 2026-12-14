function contador() {
  let n = 0;                  // vive enquanto alguma closure referenciar este ambiente
  return () => ++n;
}
const c1 = contador(), c2 = contador();
c1();
c1();
console.log("c1:", c1(), "| c2:", c2());

// A closure captura a VARIÁVEL, não o valor do momento da criação.
let base = 10;
const soma = () => base + 1;
base = 20;
console.log("captura a variavel:", soma());

// var tem escopo de função: as três closures veem o mesmo i.
const comVar = [];
for (var i = 0; i < 3; i++) comVar.push(() => i);
// let cria um binding novo a cada volta do laço.
const comLet = [];
for (let j = 0; j < 3; j++) comLet.push(() => j);
console.log("var:", comVar.map((f) => f()).join(","), "| let:", comLet.map((f) => f()).join(","));

// TDZ: o let já existe desde o início do bloco, mas não pode ser lido antes da declaração.
{
  try {
    console.log(y);
  } catch (e) {
    console.log("let antes da declaracao:", e.name);
  }
  let y = 1;
}
// var é içado com o valor undefined.
console.log("var antes da atribuicao:", z);
var z = 5;
