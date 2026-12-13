// O tipo `string` não diz nada sobre encoding: a execução é a mesma do JS
// (unidades UTF-16). Bytes vivem em outro tipo, Uint8Array.
const texto: string = "a\u00E9";
const bytes: Uint8Array = new TextEncoder().encode(texto);
console.log("length:", texto.length, "| bytes UTF-8:", bytes.length);

// O compilador impede misturar os dois tipos (`bytes.toUpperCase()` não compila),
// mas não valida se os bytes são UTF-8 válidos: isso acontece na execução.
const invalido = new Uint8Array([0x61, 0xc3]); // "a" + byte inicial sem continuação

// Por padrão, TextDecoder troca bytes inválidos por U+FFFD em silêncio.
const tolerante = new TextDecoder("utf-8").decode(invalido);
const ultimo: number = tolerante.codePointAt(tolerante.length - 1) ?? 0;
console.log("tolerante: U+" + ultimo.toString(16).toUpperCase());

// Com fatal: true, o mesmo dado vira exceção, que dá para tratar.
try {
  new TextDecoder("utf-8", { fatal: true }).decode(invalido);
  console.log("decodificou");
} catch (e) {
  console.log("fatal:", e instanceof TypeError ? "TypeError" : "outro");
}

// União de literais: o compilador só aceita as strings listadas.
type Encoding = "utf-8" | "utf-16le";
const enc: Encoding = "utf-16le";
console.log("utf-16le de 'a':", new TextDecoder(enc).decode(new Uint8Array([0x61, 0x00])));
