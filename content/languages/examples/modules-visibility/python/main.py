import sys

import contador
import contador as de_novo  # segundo import: vem de sys.modules, sem reexecutar

print("main seguiu")
print("mesmo objeto:", contador is de_novo, "| em sys.modules:", "contador" in sys.modules)
contador.inc()
contador.inc()
print("_total lido de fora:", contador._total)
contador._total = 100  # e escrito de fora
print("inc depois de escrever:", contador.inc())

from contador import *  # noqa: E402,F403

print("import * trouxe inc?", "inc" in dir(), "| trouxe _total?", "_total" in dir())
c = contador.Caixa()
try:
    print(c.__saldo)  # fora da classe não há mangling: o atributo __saldo não existe
except AttributeError:
    print("c.__saldo: AttributeError")
print("c._Caixa__saldo:", c._Caixa__saldo)
