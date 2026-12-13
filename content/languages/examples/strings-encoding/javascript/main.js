// Strings JS são sequências de unidades UTF-16.
const s = "a\u00E9\u{1F642}"; // "a", "é", U+1F642
const hex = (n) => n.toString(16).toUpperCase();

console.log("length =", s.length, "(unidades UTF-16)");
console.log("[...s].length =", [...s].length, "(o iterador anda por code point)");
console.log("bytes UTF-8 =", new TextEncoder().encode(s).length);
console.log("charCodeAt(2) = U+" + hex(s.charCodeAt(2)), "(metade de um par)");
console.log("codePointAt(2) = U+" + hex(s.codePointAt(2)));

// split("") corta por unidade UTF-16 e separa o par substituto.
console.log("split('').length =", s.split("").length);

// "é" pode ser 1 code point (U+00E9) ou 2 ("e" + acento combinante U+0301).
const nfc = "\u00E9";
const nfd = "e\u0301";
console.log("nfc === nfd:", nfc === nfd);
console.log("apos normalize('NFC'):", nfc === nfd.normalize("NFC"));

// O que o usuário vê como 1 caractere é um grafema; Intl.Segmenter os conta.
const seg = new Intl.Segmenter("pt-BR", { granularity: "grapheme" });
console.log("grafemas em nfd:", [...seg.segment(nfd)].length, "| length:", nfd.length);
