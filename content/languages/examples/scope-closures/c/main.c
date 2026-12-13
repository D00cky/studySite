#include <stdio.h>

static int chamadas = 0;    // escopo de arquivo, duração estática: vive o programa inteiro

static int proximo(void) {
    static int n = 0;       // escopo de bloco, mas duração estática: sobrevive entre chamadas
    chamadas++;
    return ++n;
}

// C não tem closures: o "ambiente" vira uma struct passada à mão junto do ponteiro de função.
typedef struct { int passo; int atual; } Ctx;
static int avanca(Ctx *c) { c->atual += c->passo; return c->atual; }

static int aplica(int (*f)(Ctx *), Ctx *c, int vezes) {
    int r = 0;
    for (int i = 0; i < vezes; i++) r = f(c);
    return r;
}

int main(void) {
    int x = 1;
    {
        int x = 2;          // sombreia o x de fora só dentro deste bloco
        printf("bloco: x = %d\n", x);
    }
    printf("fora: x = %d\n", x);

    proximo();
    proximo();
    int terceiro = proximo();   // chamada separada: a ordem de avaliação dos argumentos não é definida
    printf("static local: %d | chamadas: %d\n", terceiro, chamadas);

    Ctx de10 = {10, 0}, de1 = {1, 0};   // dois "ambientes" independentes
    printf("passo 10, 3x: %d | passo 1, 2x: %d\n", aplica(avanca, &de10, 3), aplica(avanca, &de1, 2));
    return 0;
}
