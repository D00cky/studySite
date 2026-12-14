import itertools


def conta_ate(n):
    for i in range(1, n + 1):
        print("  gera", i)
        yield i  # pausa aqui até o próximo next()
    print("  fim do gerador")


g = conta_ate(3)
print("criado, nada rodou")
print("next:", next(g))
print("list do resto:", list(g))
print("de novo:", list(g), "(iterador esgotado)")

# Genexp, map, filter e zip são iteradores lazy de uma passada.
quadrados = (x * x for x in range(10))
print("9 in quadrados:", 9 in quadrados, "| resto:", list(quadrados))
m = map(str.upper, ["a", "b"])
print("map duas vezes:", list(m), list(m))
# range e list são iteráveis: cada for pede um iterador novo.
r = range(3)
print("range duas vezes:", list(r), list(r))
print("iter(g) is g:", iter(g) is g, "| iter(r) is r:", iter(r) is r)

# Fonte infinita + islice: só puxa o necessário.
pares = (n * n for n in itertools.count() if n % 2 == 0)
print("quadrados pares:", list(itertools.islice(pares, 4)))
