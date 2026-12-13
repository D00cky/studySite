// TS não tem `throws` no tipo: a assinatura não diz que JSON.parse pode lançar.
// Alternativa comum: devolver o erro como valor (Result-like, união discriminada).
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function parsePorta(s: string): Result<number> {
  const n = Number(s);
  if (!Number.isInteger(n) || n < 1 || n > 65535) {
    return { ok: false, error: `porta invalida: ${s}` };
  }
  return { ok: true, value: n };
}

for (const entrada of ["8080", "http", "70000"]) {
  const r = parsePorta(entrada);
  // Sem checar r.ok, `r.value` não compila: o compilador força o tratamento.
  if (r.ok) console.log("ok:", r.value + 1);
  else console.log("erro:", r.error);
}

// Com strict, a variável do catch é `unknown`: é preciso estreitar o tipo.
try {
  JSON.parse("{ruim");
} catch (e) {
  if (e instanceof SyntaxError) console.log("catch estreitado para:", e.name);
  else console.log("outro erro");
}
