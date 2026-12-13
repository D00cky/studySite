// A busca de propriedade sobe pela cadeia de protótipos ([[Prototype]]).
const animal = {
  som() { return "..."; },
  fala() { return `${this.nome} diz ${this.som()}`; },
};
const gato = Object.create(animal);
gato.nome = "Mia";
gato.som = () => "miau";       // propriedade própria sombreia a do protótipo
console.log(gato.fala());
console.log("fala e propria?", Object.hasOwn(gato, "fala"), "| som e propria?", Object.hasOwn(gato, "som"));

// Mudar o protótipo muda todo objeto que delega a ele, inclusive os já criados.
const pato = Object.create(animal);
pato.nome = "Donald";
animal.som = () => "quack";
console.log(pato.fala());

// class é açúcar sobre protótipos.
class Forma { area() { return 0; } }
class Ret extends Forma {
  constructor(a, b) { super(); this.a = a; this.b = b; }
  area() { return this.a * this.b; }
}
const r = new Ret(2, 3);
console.log("area:", r.area(), "| proto e Ret.prototype:", Object.getPrototypeOf(r) === Ret.prototype, "| typeof Ret:", typeof Ret);
Ret.prototype.area = function () { return -1; };   // vale para instâncias já criadas
console.log("depois de trocar Ret.prototype.area:", r.area());

// Duck typing: qualquer objeto com um método area serve.
const formas = [r, { area: () => 7 }];
console.log("soma das areas:", formas.reduce((s, f) => s + f.area(), 0));
