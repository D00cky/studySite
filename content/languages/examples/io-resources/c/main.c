#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <sys/stat.h>

static long tamanho(const char *p) {
    struct stat st;
    return stat(p, &st) == 0 ? (long)st.st_size : -1;
}

int main(void) {
    const char *caminho = "/tmp/io-recursos.txt";
    FILE *f = fopen(caminho, "w");
    if (!f) { perror("fopen"); return 1; }
    fputs("linha 1\n", f);
    // O FILE* guarda o texto num buffer do processo: o kernel ainda não recebeu nada.
    printf("depois de fputs: %ld bytes no arquivo\n", tamanho(caminho));
    fflush(f);                       // agora sim acontece o write(2)
    printf("depois de fflush: %ld bytes\n", tamanho(caminho));
    fputs("linha 2\n", f);
    // fclose descarrega o buffer e libera o descritor; o retorno também pode indicar erro.
    if (fclose(f) != 0) { perror("fclose"); return 1; }
    printf("depois de fclose: %ld bytes\n", tamanho(caminho));

    // Sem destrutores nem finally: no caminho de erro, cada recurso é liberado à mão (goto).
    FILE *a = NULL, *b = NULL;
    a = fopen(caminho, "r");
    if (!a) goto limpa;
    b = fopen("/tmp/nao-existe/x.txt", "r");
    if (!b) { puts("segundo fopen falhou; liberando o que ja abriu"); goto limpa; }
    puts("nunca chega aqui");
limpa:
    if (b) fclose(b);
    if (a) { fclose(a); puts("a fechado"); }
    return 0;
}
