// Uma thread, um event loop: cada trecho roda até o fim sem ser interrompido.
// Ordem: código síncrono -> todas as microtasks (promises) -> próxima macrotask (timers).
console.log("1 sincrono");
setTimeout(() => console.log("5 macrotask (setTimeout 0)"), 0);
Promise.resolve().then(() => console.log("3 microtask (then)"));
queueMicrotask(() => console.log("4 microtask (queueMicrotask)"));
console.log("2 sincrono, fim do script");

// Sem threads não há corrida de memória, mas ainda há corrida lógica:
// `await` entre ler e gravar deixa outra tarefa intercalar.
let saldo = 0;
async function depositaComAwait() {
  const lido = saldo;
  await null;          // cede a vez: a outra tarefa também lê 0
  saldo = lido + 10;
}
async function depositaSemAwait() {
  saldo += 10;         // leitura e escrita no mesmo trecho síncrono
}

setTimeout(async () => {
  await Promise.all([depositaComAwait(), depositaComAwait()]);
  console.log("6 dois depositos com await no meio:", saldo);
  saldo = 0;
  await Promise.all([depositaSemAwait(), depositaSemAwait()]);
  console.log("7 dois depositos sem await:", saldo);
}, 0);
