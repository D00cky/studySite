// Sem checked exceptions: qualquer função pode lançar qualquer valor.
function parseConfig(texto) {
  return JSON.parse(texto); // lança SyntaxError se o JSON for inválido
}

try {
  parseConfig("{ruim");
} catch (e) {
  console.log("1 capturado:", e.name, e instanceof SyntaxError);
} finally {
  console.log("2 finally");
}

// throw aceita qualquer valor; uma string não tem stack nem name.
try {
  throw "so uma string";
} catch (e) {
  console.log("3 tipo do erro:", typeof e, "| stack:", e.stack);
}

// Erro em função async vira promise rejeitada: try sem await não captura.
async function falha() {
  throw new Error("async falhou");
}

async function main() {
  try {
    const p = falha();
    console.log("4 try sem await terminou sem erro");
    await p; // agora a rejeição vira exceção aqui dentro
  } catch (e) {
    console.log("5 capturado com await:", e.message);
  }
}

main();
console.log("4.5 main() devolveu a promise e o codigo sincrono seguiu");
