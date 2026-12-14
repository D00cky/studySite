#include <stdio.h>

#include "contador.h"

// `extern int total;` compilaria aqui, mas o linker falharia: undefined reference to `total'.

int main(void) {
    contador_inc();
    contador_inc();
    int n = contador_inc();
    printf("contador_inc: %d | contador_publico: %d\n", n, contador_publico);
    // Global externo: qualquer módulo escreve nele, sem passar pela função.
    contador_publico = 100;
    printf("escrito de fora: %d\n", contador_publico);
    return 0;
}
