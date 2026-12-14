# Em Python todo erro é exceção, e nenhuma é verificada pelo compilador.
def porta(s):
    n = int(s)  # lança ValueError se s não for inteiro
    if not 1 <= n <= 65535:
        raise ValueError(f"porta fora do intervalo: {n}")
    return n


for entrada in ["8080", "http", "70000"]:
    try:
        n = porta(entrada)
    except ValueError as e:
        print("erro:", e)
    else:                      # só roda se o try não lançou
        print("ok:", n)


def com_finally():
    try:
        return "valor do try"
    finally:
        print("finally roda antes do return sair")


print(com_finally())

# raise ... from preserva a causa (__cause__) para quem depura.
try:
    try:
        {}["chave"]
    except KeyError as e:
        raise RuntimeError("config incompleta") from e
except RuntimeError as e:
    print(e, "<-", type(e.__cause__).__name__)
