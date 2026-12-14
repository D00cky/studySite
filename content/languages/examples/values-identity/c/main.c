#include <stdio.h>
#include <string.h>

struct ponto { int x, y; };

int main(void) {
    // Escalares: == compara os valores (bits interpretados pelo tipo).
    int a = 7, b = 7;
    printf("int a == b: %d\n", a == b);

    // Dois arrays com o mesmo conteúdo são dois objetos distintos.
    // Usado como valor, o array decai para o endereço do 1º elemento
    // (o gcc avisa ao comparar dois arrays direto: -Warray-compare).
    char s1[] = "abc";
    char s2[] = "abc";
    const char *e1 = s1, *e2 = s2;
    printf("e1 == e2 (enderecos): %d\n", e1 == e2);
    printf("strcmp(s1, s2) == 0 (conteudo): %d\n", strcmp(s1, s2) == 0);

    // Identidade em C = endereço. Dois ponteiros para o mesmo objeto são iguais.
    char *p = s1;
    printf("p == s1: %d\n", p == s1);

    // struct não tem ==: "p1 == p2" nem compila. Compare campo a campo.
    // (memcmp seria arriscado: bytes de padding têm valor indeterminado.)
    struct ponto p1 = {1, 2}, p2 = {1, 2};
    printf("p1 e p2 campo a campo: %d\n", p1.x == p2.x && p1.y == p2.y);
    return 0;
}
