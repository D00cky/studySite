# Tipagem dinâmica e forte: o tipo é do objeto, e não há conversão implícita entre str e int.


def maior[T: (int, str)](xs: list[T]) -> T:  # PEP 695 (3.12+): parâmetro de tipo na def
    return max(xs)


print("maior:", maior([3, 9, 4]), "|", maior(["b", "a"]))


# Anotações não são checadas em runtime; só ferramentas como mypy e pyright as leem.
def dobro(n: int) -> int:
    return n * 2


print("dobro('ab'):", dobro("ab"))
print("anotacoes de dobro:", dobro.__annotations__)
try:
    max([10, "100"])
except TypeError as e:
    print("max([10, '100']):", type(e).__name__)

# list[int] é só a classe list com metadados; isinstance não sabe checar o parâmetro.
print("type(list[int]()):", type(list[int]()).__name__, "| __args__:", list[int].__args__)
try:
    isinstance([1], list[int])
except TypeError as e:
    print("isinstance com list[int]:", type(e).__name__)

# O nome não tem tipo: ele só aponta para objetos de tipos diferentes.
x = 1
antes = type(x).__name__
x = "um"
print("x:", antes, "->", type(x).__name__)
