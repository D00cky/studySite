# Nomes em Python apontam para objetos; atribuir nunca copia.
def anexa(lista):
    lista.append("b")      # muta o objeto compartilhado


def reatribui(lista):
    lista = ["z"]          # liga o nome local a outro objeto


a = ["a"]
anexa(a)
print("apos anexa:", a)
reatribui(a)
print("apos reatribui:", a)

# += em lista muta no lugar (__iadd__); em tupla cria objeto novo.
b = a
b += ["c"]
print("lista: a =", a, "| b is a:", b is a)
t = (1,)
u = t
u += (2,)
print("tupla: t =", t, "| u is t:", u is t)


# O default é avaliado uma vez, na definição: a lista é compartilhada entre chamadas.
def registra(evento, log=[]):
    log.append(evento)
    return log


registra("x")
print("default mutavel:", registra("y"))
