#include <stdbool.h>
#include <stdio.h>

// C não tem protocolo de iteração: um "iterador" é estado explícito + uma função next.
typedef struct { int atual, fim, passo; } Faixa;
static bool proximo(Faixa *it, int *out) {
    if (it->atual >= it->fim) return false;
    *out = it->atual;
    it->atual += it->passo;
    return true;
}

static int chamadas = 0;
static bool caro(int x) { chamadas++; return x > 10; }

int main(void) {
    Faixa it = {0, 10, 3};
    int v;
    printf("faixa:");
    while (proximo(&it, &v)) printf(" %d", v);
    printf("\n");

    // A única avaliação preguiçosa embutida: && e || param no primeiro resultado decisivo.
    int x = 5;
    if (x > 100 && caro(x)) puts("nunca");
    printf("chamadas de caro depois de &&: %d\n", chamadas);

    // Iterar por ponteiro: `fim` aponta um depois do último e nunca é lido.
    int arr[] = {1, 2, 3, 4}, soma = 0;
    for (int *p = arr, *fim = arr + 4; p != fim; p++) soma += *p;
    printf("soma por ponteiro: %d\n", soma);

    // O iterador é só dados: copiar a struct copia a posição.
    Faixa a = {0, 3, 1}, b;
    proximo(&a, &v);
    b = a;
    proximo(&a, &v);
    printf("copia anda independente: a.atual=%d b.atual=%d\n", a.atual, b.atual);
    return 0;
}
