import math
from decimal import Decimal

# / sempre devolve float; // arredonda para baixo (floor), e % acompanha o //.
print("7/2 =", 7 / 2, "| 7//2 =", 7 // 2, "| -7//2 =", -7 // 2, "| -7%2 =", -7 % 2)

# int tem precisão arbitrária: não há overflow.
print("2**64 =", 2**64, "| 2**64 + 1 - 2**64 =", 2**64 + 1 - 2**64)

# float é double IEEE 754, como em C, Java e JS.
print("0.1 + 0.2 =", 0.1 + 0.2, "| == 0.3:", 0.1 + 0.2 == 0.3)
print("isclose:", math.isclose(0.1 + 0.2, 0.3), "| Decimal:", Decimal("0.1") + Decimal("0.2"))

# Converter int grande para float perde precisão.
print("float(2**53 + 1) =", float(2**53 + 1), "| int(de volta) =", int(float(2**53 + 1)))

# round arredonda para o par mais próximo (banker's rounding).
print("round(0.5), round(1.5), round(2.5) =", round(0.5), round(1.5), round(2.5))

# bool é subclasse de int; str e int não se convertem sozinhos.
print("True + True =", True + True)
try:
    print("5" + 2)
except TypeError as e:
    print("'5' + 2:", type(e).__name__)
try:
    print(1 / 0)
except ZeroDivisionError as e:
    print("1/0:", e)
print("1e308 * 10 =", 1e308 * 10)
