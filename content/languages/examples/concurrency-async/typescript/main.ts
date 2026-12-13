// Mesmo event loop do JS. Os tipos descrevem o resultado de promises;
// a ordem de conclusão continua sendo decidida pelo event loop.

// Simula trabalho que termina após `passos` voltas de microtask (determinístico).
async function tarefa(nome: string, passos: number): Promise<string> {
  for (let i = 0; i < passos; i++) await null;
  console.log("terminou", nome);
  return nome;
}

async function main(): Promise<void> {
  // Promise.all espera todas; o resultado segue a ordem de ENTRADA, não de conclusão.
  // O tipo é a tupla [string, string, string], posição a posição.
  const nomes = await Promise.all([tarefa("lenta", 3), tarefa("rapida", 1), tarefa("media", 2)]);
  console.log("Promise.all:", nomes.join(","));

  // Promise.race resolve com a primeira que terminar; a perdedora NÃO é cancelada.
  const primeira = await Promise.race([tarefa("x", 2), tarefa("y", 1)]);
  console.log("Promise.race:", primeira);

  // Esquecer o await compila: `p` é Promise<string>, não string.
  // O compilador só reclama se você usar p como string (ex.: p.toUpperCase()).
  const p = tarefa("esquecida", 1);
  console.log("sem await:", p instanceof Promise);
  await p;
}

main();
