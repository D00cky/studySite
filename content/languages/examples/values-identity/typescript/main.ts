// Tipos são estruturais e apagados na execução: nada aqui muda o === do JS.
type Ponto = { x: number; y: number };
type Vetor = { x: number; y: number };

const p: Ponto = { x: 1, y: 2 };
const v: Vetor = p; // aceito: mesma forma = tipo compatível (não é nominal)
console.log("p === v:", p === v); // mesmo objeto

const q: Ponto = { x: 1, y: 2 };
console.log("p === q:", p === q); // forma igual, identidade diferente

// "Brand": truque só de tipo para impedir misturar ids com a mesma forma.
type UserId = string & { readonly __marca: "UserId" };
type OrderId = string & { readonly __marca: "OrderId" };
const userId = "42" as UserId;
const orderId = "42" as OrderId;
// buscaUsuario(orderId) não compila, mas na execução os dois são só strings:
console.log("userId === orderId (como string):", (userId as string) === (orderId as string));
console.log("typeof userId:", typeof userId);

// O compilador recusa comparações sem sobreposição de tipos (erro TS2367),
// por exemplo `p.x === "1"`; esse erro nunca chega à execução.
const igual = (a: Ponto, b: Ponto): boolean => a.x === b.x && a.y === b.y;
console.log("igual(p, q):", igual(p, q));
