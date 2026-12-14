#include <errno.h>
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>

// Convenção comum: retorna 0 em sucesso, -1 em erro; o resultado sai por ponteiro.
int parse_int(const char *s, int *saida) {
    char *fim;
    errno = 0;                       // strtol só escreve errno em erro: zere antes
    long v = strtol(s, &fim, 10);
    if (fim == s || *fim != '\0') return -1;           // nada lido ou lixo no fim
    if (errno == ERANGE || v < INT_MIN || v > INT_MAX) return -1;
    *saida = (int)v;
    return 0;
}

int main(void) {
    const char *entradas[] = {"42", "4x", "99999999999999999999"};
    for (int i = 0; i < 3; i++) {
        int v = -7;
        int rc = parse_int(entradas[i], &v);
        // Se o chamador ignorar rc, segue com v = -7 sem nenhum aviso.
        printf("%s -> rc=%d v=%d\n", entradas[i], rc, v);
    }

    // atoi não tem como sinalizar erro: "abc" e "0" dão o mesmo resultado.
    printf("atoi(\"abc\") = %d\n", atoi("abc"));

    // Funções da libc sinalizam por retorno (NULL) + errno.
    FILE *f = fopen("/nao/existe.txt", "r");
    printf("fopen: %s, errno == ENOENT: %d\n", f == NULL ? "NULL" : "ok", errno == ENOENT);
    return 0;
}
