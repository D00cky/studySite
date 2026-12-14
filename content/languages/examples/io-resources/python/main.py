import os
from contextlib import ExitStack

caminho = "/tmp/io-recursos.txt"
f = open(caminho, "w")
f.write("linha 1\n")
# open() devolve um objeto com buffer: o texto ainda está na memória do processo.
print("depois de write:", os.path.getsize(caminho), "bytes")
f.flush()
print("depois de flush:", os.path.getsize(caminho), "bytes")
f.close()


class Recurso:
    def __init__(self, nome):
        self.nome = nome

    def __enter__(self):
        print("abre", self.nome)
        return self

    def __exit__(self, tipo, valor, tb):
        print("fecha", self.nome, "| excecao:", tipo.__name__ if tipo else None)
        return False  # False: não engole a exceção


try:
    with Recurso("A"), Recurso("B"):
        raise ValueError("falha no meio")
except ValueError as e:
    print("except:", e)

with ExitStack() as pilha:  # número variável de recursos, fechados na ordem inversa
    for nome in ["x", "y"]:
        pilha.enter_context(Recurso(nome))
    print("todos abertos")
with open(caminho) as g:
    print("linhas:", len(g.readlines()))
print("g.closed depois do with:", g.closed)
