#include <stdio.h>
#include <string.h>

// Conta code points em UTF-8: todo byte que não é de continuação (10xxxxxx).
size_t code_points(const char *s) {
    size_t n = 0;
    for (; *s; s++)
        if (((unsigned char)*s & 0xC0) != 0x80) n++;
    return n;
}

int main(void) {
    // "a", "é" (U+00E9) e U+1F642 escritos como bytes UTF-8 explícitos.
    // Para C, string é só um array de char terminado em '\0': sem encoding.
    const char s[] = "a\xC3\xA9\xF0\x9F\x99\x82";
    printf("sizeof = %zu (inclui o '\\0')\n", sizeof s);
    printf("strlen = %zu (bytes)\n", strlen(s));
    printf("code points = %zu\n", code_points(s));

    printf("bytes:");
    for (size_t i = 0; i < strlen(s); i++) printf(" %02X", (unsigned char)s[i]);
    printf("\n");

    // Cortar no byte 2 parte o "é" ao meio: sobra um byte inválido sozinho.
    char corte[3];
    memcpy(corte, s, 2);
    corte[2] = '\0';
    printf("corte[1] = %02X (meio de um caractere)\n", (unsigned char)corte[1]);

    // Um '\0' no meio encerra a string para todas as funções de <string.h>.
    const char com_nul[] = "ab\0cd";
    printf("com_nul: sizeof = %zu, strlen = %zu\n", sizeof com_nul, strlen(com_nul));
    return 0;
}
