#include <stdio.h>
#include <stdlib.h>
#include <string.h>

// "Genérico" em C: void* + tamanho em bytes. O compilador não sabe o tipo real.
static void troca(void *a, void *b, size_t n) {
    unsigned char tmp[64];
    memcpy(tmp, a, n);
    memcpy(a, b, n);
    memcpy(b, tmp, n);
}

static int cmp_int(const void *a, const void *b) {
    int x = *(const int *)a, y = *(const int *)b;   // o cast é uma promessa sua, não checada
    return (x > y) - (x < y);
}

// _Generic (C11): escolhe pelo tipo estático em tempo de compilação, sem custo em runtime.
#define NOME_TIPO(x) _Generic((x), int: "int", double: "double", char *: "char *", default: "outro")

int main(void) {
    int a = 1, b = 2;
    troca(&a, &b, sizeof a);
    printf("troca: a=%d b=%d\n", a, b);

    int v[] = {30, 10, 20};
    qsort(v, 3, sizeof v[0], cmp_int);
    printf("qsort: %d %d %d\n", v[0], v[1], v[2]);

    printf("_Generic: %s %s %s %s\n", NOME_TIPO(1), NOME_TIPO(1.0), NOME_TIPO("x"), NOME_TIPO('x'));

    // Conversões implícitas: o tipo da variável decide, e o valor se adapta calado.
    int t = 3.99;
    double d = 7 / 2;            // divisão inteira primeiro, conversão depois
    printf("int t = 3.99 -> %d | double d = 7 / 2 -> %.1f\n", t, d);
    return 0;
}
