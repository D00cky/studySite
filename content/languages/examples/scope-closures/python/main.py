def contador():
    n = 0

    def inc():
        nonlocal n  # sem isto, `n += 1` faria n local e daria UnboundLocalError
        n += 1
        return n

    return inc


c1, c2 = contador(), contador()
c1()
c1()
print("c1:", c1(), "| c2:", c2())
print("celula de c1:", c1.__code__.co_freevars, c1.__closure__[0].cell_contents)

# Closures capturam a variável (célula), não o valor: late binding.
fs = [lambda: i for i in range(3)]
print("late binding:", [f() for f in fs])
gs = [lambda i=i: i for i in range(3)]  # o default é avaliado na definição
print("default fixa:", [g() for g in gs])

total = 10


def le_e_atribui():
    try:
        print(total)  # total é local na função INTEIRA, por causa da atribuição abaixo
    except UnboundLocalError as e:
        print("ler antes de atribuir:", type(e).__name__)
    total = 1
    return total


le_e_atribui()
for k in range(3):  # for e if não criam escopo: k continua existindo
    pass
print("k depois do for:", k, "| global total:", total)
