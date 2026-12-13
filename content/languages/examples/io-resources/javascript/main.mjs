import fs from "node:fs";
import { once } from "node:events";

const caminho = "/tmp/io-recursos-js.txt";

// writeSync não tem buffer no processo: cada chamada vira um write(2).
const fd = fs.openSync(caminho, "w");
try {
  fs.writeSync(fd, "linha 1\n");
  console.log("depois de writeSync:", fs.statSync(caminho).size, "bytes");
} finally {
  fs.closeSync(fd);                 // finally: fecha mesmo se o write lançar
  console.log("fd fechado");
}
try {
  fs.writeSync(fd, "x");
} catch (e) {
  console.log("usar o fd depois de fechar:", e.code);
}

// Stream: write() só enfileira; a escrita acontece depois, no thread pool do libuv.
const ws = fs.createWriteStream(caminho, { flags: "a" });
console.log("write() devolveu:", ws.write("linha 2\n"), "| bytesWritten:", ws.bytesWritten);
ws.end();
await once(ws, "finish");          // só depois deste evento os bytes chegaram ao arquivo
console.log("depois de finish: bytesWritten =", ws.bytesWritten, "| arquivo:", fs.statSync(caminho).size, "bytes");
// Esquecer o end() deixa o descritor aberto até o processo terminar; nada avisa.
