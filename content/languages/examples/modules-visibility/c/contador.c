#include "contador.h"

// static em escopo de arquivo = linkage interno: o linker não exporta estes nomes.
static int total = 0;
static int dobra(int x) { return x * 2; }

// Sem static = linkage externo: qualquer .o pode declarar e usar.
int contador_publico = 0;

int contador_inc(void) {
    total++;
    contador_publico = dobra(total);
    return total;
}
