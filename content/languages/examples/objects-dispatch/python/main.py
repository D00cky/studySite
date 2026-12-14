from typing import Protocol


class Forma(Protocol):  # Protocol: interface estrutural, só para o checador de tipos
    def area(self) -> float: ...


class Ret:
    def __init__(self, a, b):
        self.a, self.b = a, b

    def area(self):
        return self.a * self.b


class Tri(Ret):
    def area(self):
        return super().area() / 2


class Pato:  # não herda de nada: duck typing
    def area(self):
        return 7


formas: list[Forma] = [Ret(2, 3), Tri(2, 3), Pato()]
print([(type(f).__name__, f.area()) for f in formas])
# Busca de atributo: instância, depois classe e bases na ordem da MRO.
print("MRO de Tri:", [c.__name__ for c in Tri.__mro__])
r = Ret(1, 1)
r.area = lambda: -1  # atributo da instância sombreia o método da classe
print("r.area():", r.area())
# Métodos especiais são buscados no TIPO, não na instância.
r.__len__ = lambda: 5
try:
    len(r)
except TypeError:
    print("len(r) com __len__ na instancia: TypeError")
Ret.__len__ = lambda self: 3
print("len(r) com __len__ na classe:", len(r))
