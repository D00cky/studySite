// O `run` separa as etapas: pré-processador (.i), compilador (.s), montador (.o) e linker.
// O que se resolve na compilação não existe mais quando o binário roda.
#include <stdio.h>

#define DOBRO(x) x * 2   // macro: troca de texto, sem parênteses de propósito

// Checado pelo compilador; não gera nenhuma instrução.
_Static_assert(sizeof(int) >= 2, "int pequeno demais");

int main(void) {
    int i = 0;
    // sizeof não avalia a expressão (exceto VLA): o i++ nunca roda.
    size_t n = sizeof(i++);
    printf("sizeof(i++) = %zu, i = %d\n", n, i);
    // O pré-processador escreveu 1 + 2 * 2 no lugar: texto, não chamada de função.
    printf("DOBRO(1 + 2) = %d\n", DOBRO(1 + 2));
    // __LINE__ virou um número no texto antes de o compilador ver o código.
    printf("linha no fonte: %d\n", __LINE__);
    return 0;
}
