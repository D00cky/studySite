// ICU completo: small-icu formataria o mês em inglês e não segmentaria grafemas assim.
const mes = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 15)));
const grafemas = [...new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment("é")].length;
console.log("ola de", "JavaScript", mes, grafemas);
