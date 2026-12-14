// await no topo: o tsc precisa tratar o arquivo como módulo ES, como o Node faz.
const nome: string = await Promise.resolve("TypeScript");
console.log(`ola de ${nome}`);
