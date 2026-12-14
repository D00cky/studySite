import asyncio
import threading

# CPython padrão: o GIL deixa uma thread por vez executar bytecode, mas a troca pode cair
# entre ler e gravar `contador += 1`. O Lock segue necessário (o build free-threaded nem tem GIL).
contador = 0
trava = threading.Lock()


def trabalho():
    global contador
    for _ in range(100_000):
        with trava:
            contador += 1


threads = [threading.Thread(target=trabalho) for _ in range(4)]
for t in threads:
    t.start()
for t in threads:
    t.join()  # só lemos o resultado depois de todas terminarem
print("threads com Lock:", contador)

# asyncio: uma thread, troca de tarefa só em `await` (cooperativo).
saldo = 0


async def deposita():
    global saldo
    lido = saldo
    await asyncio.sleep(0)  # cede a vez: a outra tarefa lê o mesmo valor
    saldo = lido + 10


async def main():
    await asyncio.gather(deposita(), deposita())
    print("asyncio, dois depositos com await no meio:", saldo)


asyncio.run(main())
