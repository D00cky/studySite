print("  [contador.py executado]")

__all__ = ["inc"]  # só controla o `from contador import *`
_total = 0  # convenção: underscore = interno; nada impede o acesso


def inc():
    global _total
    _total += 1
    return _total


class Caixa:
    def __init__(self):
        self.__saldo = 10  # name mangling: o nome real vira _Caixa__saldo
