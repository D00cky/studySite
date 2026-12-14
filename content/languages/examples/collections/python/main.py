# list: array dinâmico de REFERÊNCIAS a objetos; tuple: sequência imutável.
lista = [1, 2]
lista.append(3)
print("list:", lista)

# * repete a referência, não copia o objeto interno.
grade = [[0] * 2] * 2
grade[0][0] = 9
print("[[0]*2]*2 depois de grade[0][0] = 9:", grade)
grade_ok = [[0] * 2 for _ in range(2)]
grade_ok[0][0] = 9
print("compreensao:", grade_ok)

# Tupla imutável guarda referências; o objeto referenciado pode mudar.
t = (1, [2])
t[1].append(3)
print("tupla com lista dentro:", t)
try:
    t[1] += [4]  # o append acontece, e depois a atribuição na tupla falha
except TypeError:
    print("t[1] += [4] lancou TypeError, mas t =", t)

# Fatia de list cria uma lista nova (cópia rasa).
orig = [[1], [2]]
fatia = orig[:]
fatia.append([3])
fatia[0].append(99)
print("orig:", orig, "| fatia is orig:", fatia is orig)

# Remover enquanto itera pula elementos (o índice avança sobre a lista encolhida).
# Correto: iterar sobre uma cópia (xs[:]) ou filtrar para uma lista nova.
xs = [2, 4, 6, 7]
for x in xs:
    if x % 2 == 0:
        xs.remove(x)
print("remover durante iteracao:", xs)
