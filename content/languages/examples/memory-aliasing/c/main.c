#include <stdio.h>

struct ponto { int x, y; };

// struct por valor: a função recebe uma cópia inteira.
void move_copia(struct ponto p) { p.x = 99; printf("dentro de move_copia: p.x = %d\n", p.x); }

// Ponteiro por valor: a cópia do endereço ainda aponta para o original.
void move_ptr(struct ponto *p) { p->x = 99; }

// Reatribuir o parâmetro muda só a cópia local do endereço.
void troca_alvo(struct ponto *p) { static struct ponto outro = {-1, -1}; p = &outro; p->x = 0; }

// Array como parâmetro decai para ponteiro: não há cópia dos elementos.
void zera_primeiro(int v[]) { v[0] = 0; }

int main(void) {
    struct ponto a = {1, 2};
    move_copia(a);
    printf("apos move_copia: a.x = %d\n", a.x);
    move_ptr(&a);
    printf("apos move_ptr: a.x = %d\n", a.x);
    troca_alvo(&a);
    printf("apos troca_alvo: a.x = %d\n", a.x);

    // Atribuição de struct copia; de ponteiro cria um alias.
    struct ponto b = a;   b.y = 50;
    struct ponto *c = &a; c->y = 70;
    printf("a.y = %d, b.y = %d\n", a.y, b.y);

    int v[3] = {5, 6, 7};
    zera_primeiro(v);
    printf("v[0] = %d\n", v[0]);
    return 0;
}
