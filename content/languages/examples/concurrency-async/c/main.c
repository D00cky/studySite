#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>

#define THREADS 4
#define VOLTAS 100000

// Threads do SO são preemptivas e rodam em paralelo: todo dado compartilhado
// precisa de sincronização. `contador++` sem proteção perde incrementos.
static long com_mutex = 0;
static atomic_long atomico = 0;
static pthread_mutex_t trava = PTHREAD_MUTEX_INITIALIZER;
static long parcial[THREADS]; // cada thread escreve só no próprio slot

static void *trabalho(void *arg) {
    long id = (long)arg;
    for (int i = 0; i < VOLTAS; i++) {
        pthread_mutex_lock(&trava);
        com_mutex++;                       // seção crítica
        pthread_mutex_unlock(&trava);
        atomic_fetch_add(&atomico, 1);     // read-modify-write indivisível
        parcial[id]++;                     // sem compartilhamento, sem trava
    }
    return NULL;
}

int main(void) {
    pthread_t t[THREADS];
    for (long i = 0; i < THREADS; i++) pthread_create(&t[i], NULL, trabalho, (void *)i);
    // A ordem de execução entre threads é imprevisível; por isso só lemos depois do join.
    for (int i = 0; i < THREADS; i++) pthread_join(t[i], NULL);

    long soma = 0;
    for (int i = 0; i < THREADS; i++) soma += parcial[i];
    printf("mutex: %ld\n", com_mutex);
    printf("atomico: %ld\n", atomic_load(&atomico));
    printf("slots privados: %ld\n", soma);
    return 0;
}
