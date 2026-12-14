# CPython compila o módulo inteiro para bytecode antes de executar a primeira linha.
# Erro de sintaxe impede tudo; NameError só aparece quando a linha roda.

quebrado = "print('nunca roda')\nx = )"
try:
    compile(quebrado, "<quebrado>", "exec")
except SyntaxError as e:
    print("1 compile falhou na linha", e.lineno, "e nada rodou")

codigo = compile("print('2 primeira linha rodou')\nnao_existe()", "<valido>", "exec")
print("2 compilou para:", type(codigo).__name__)
try:
    exec(codigo, {})
except NameError as e:
    print("2 falhou so ao executar:", e)


def usa_limite():
    return limite * 2  # 'limite' ainda não existe: o nome só é procurado na chamada


limite = 21
print("3 nome resolvido na chamada:", usa_limite())
# O corpo da função também foi compilado antes: é um code object com os nomes que usa.
print("4 co_names:", usa_limite.__code__.co_names)
