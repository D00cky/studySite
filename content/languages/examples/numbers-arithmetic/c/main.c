#include <limits.h>
#include <stdio.h>

int main(void) {
    // Divisão inteira trunca em direção a zero (C99); o resto tem o sinal do dividendo.
    printf("7/2 = %d | -7/2 = %d | -7%%2 = %d\n", 7 / 2, -7 / 2, -7 % 2);
    printf("7/2.0 = %.1f\n", 7 / 2.0);   // um operando double: a conta toda vira double

    // unsigned dá a volta (módulo 2^N) por definição.
    unsigned int u = UINT_MAX;
    printf("UINT_MAX + 1 = %u\n", u + 1);

    // Conversões aritméticas usuais: -1 vira unsigned (UINT_MAX) antes de comparar.
    printf("-1 < 1u: %d\n", -1 < 1u);

    // unsigned char é promovido a int antes da soma; guardar de volta trunca.
    unsigned char a = 200, b = 100;
    unsigned char c = a + b;
    printf("200 + 100: como int = %d, em unsigned char = %d\n", a + b, c);

    // Overflow de int com sinal é comportamento indefinido: teste ANTES de somar.
    int x = INT_MAX;
    if (x > INT_MAX - 1) printf("INT_MAX + 1: estouraria, conta evitada\n");

    // double binário: 0.1 não tem representação exata.
    printf("0.1 + 0.2 == 0.3: %d | %.17g\n", 0.1 + 0.2 == 0.3, 0.1 + 0.2);
    printf("1.0 / 0 = %f\n", 1.0 / 0);   // IEEE 754: infinito (1 / 0 inteiro seria UB)
    return 0;
}
