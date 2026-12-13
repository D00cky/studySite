#include <stdio.h>

// Dispatch dinâmico à mão: cada "objeto" aponta para uma tabela de funções (vtable).
typedef struct Forma Forma;
typedef struct {
    const char *nome;
    double (*area)(const Forma *);
} VTable;
struct Forma {
    const VTable *vt;
    double a, b;
};

static double area_ret(const Forma *f) { return f->a * f->b; }
static double area_tri(const Forma *f) { return f->a * f->b / 2; }

static const VTable RET = {"retangulo", area_ret};
static const VTable TRI = {"triangulo", area_tri};

int main(void) {
    Forma fs[] = {{&RET, 2, 3}, {&TRI, 2, 3}};
    for (int i = 0; i < 2; i++) {
        // Chamada indireta: o endereço da função é lido do objeto em runtime.
        printf("%s: %.1f\n", fs[i].vt->nome, fs[i].vt->area(&fs[i]));
    }
    // "Mudar de classe" é só trocar o ponteiro da tabela.
    fs[1].vt = &RET;
    printf("depois de trocar a vtable: %s %.1f\n", fs[1].vt->nome, fs[1].vt->area(&fs[1]));
    // O custo em memória é um ponteiro por objeto (x86-64: 8 + 2 * 8 bytes).
    printf("sizeof(Forma) = %zu\n", sizeof(Forma));
    return 0;
}
