#include <stdio.h>
#include <stdlib.h>

// Lista dinâmica feita à mão: buffer no heap + tamanho + capacidade.
typedef struct { int *dados; size_t len, cap; } Vetor;

int push(Vetor *v, int x) {
    if (v->len == v->cap) {
        size_t nova = v->cap ? v->cap * 2 : 1;          // dobra: push amortizado O(1)
        int *p = realloc(v->dados, nova * sizeof *p);   // pode MOVER o bloco
        if (!p) return -1;                               // em falha, o antigo segue válido
        v->dados = p;
        v->cap = nova;
        printf("  realocou: cap=%zu\n", nova);
    }
    v->dados[v->len++] = x;
    return 0;
}

int main(void) {
    // Array fixo: o tamanho faz parte do tipo e não muda.
    int fixo[4] = {1, 2, 3};                        // o que faltar vira 0
    printf("fixo: %zu elementos, fixo[3] = %d\n", sizeof fixo / sizeof fixo[0], fixo[3]);
    // fixo[4] compila, mas é acesso fora dos limites: comportamento indefinido.

    Vetor v = {0};
    for (int i = 0; i < 5; i++) push(&v, i * 10);
    printf("len=%zu cap=%zu ultimo=%d\n", v.len, v.cap, v.dados[v.len - 1]);
    // Ponteiros guardados para v.dados antes de um realloc podem estar pendurados.
    free(v.dados);
    return 0;
}
