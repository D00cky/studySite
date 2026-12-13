from dataclasses import dataclass


@dataclass
class Ponto:  # dataclass gera __eq__ comparando os campos
    x: int
    y: int


class Caixa:  # classe comum herda __eq__ de object: identidade
    def __init__(self, v):
        self.v = v


a = [1, 2]
b = [1, 2]
c = a
# == chama __eq__ (valor); `is` compara identidade (mesmo objeto).
print("a == b:", a == b)
print("a is b:", a is b)
print("a is c:", a is c)

print("Ponto == Ponto:", Ponto(1, 2) == Ponto(1, 2))
print("Caixa == Caixa:", Caixa(1) == Caixa(1))

# Detalhe do CPython: ints de -5 a 256 são objetos pré-criados e reaproveitados.
# Por isso `is` "funciona" com números pequenos e falha com grandes. Use ==.
print("int('100') is int('100'):", int("100") is int("100"))
print("int('1000') is int('1000'):", int("1000") is int("1000"))

# Uso correto de `is`: singletons como None.
x = None
print("x is None:", x is None)

# NaN não é igual a si mesmo, mas `in` de lista testa identidade antes de ==.
nan = float("nan")
print("nan == nan:", nan == nan)
print("nan in [nan]:", nan in [nan])
