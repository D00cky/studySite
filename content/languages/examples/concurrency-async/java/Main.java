import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

public class Main {
    static long comLock = 0;
    static final Object trava = new Object();

    public static void main(String[] args) throws InterruptedException {
        AtomicLong atomico = new AtomicLong();
        // Threads Java são preemptivas e paralelas (sem GIL). `comLock++` sem
        // synchronized perderia incrementos: ler, somar e gravar não é atômico.
        Runnable trabalho = () -> {
            for (int i = 0; i < 100_000; i++) {
                synchronized (trava) { comLock++; }
                atomico.incrementAndGet();
            }
        };

        List<Thread> threads = new ArrayList<>();
        for (int i = 0; i < 4; i++) threads.add(Thread.ofPlatform().start(trabalho));
        // join também cria a relação happens-before: depois dele, as escritas são visíveis.
        for (Thread t : threads) t.join();
        System.out.println("plataforma, synchronized: " + comLock);
        System.out.println("plataforma, AtomicLong: " + atomico.get());

        // Virtual threads (Java 21+): baratas, multiplexadas sobre poucas threads do SO.
        // A semântica de memória é a mesma: continuam precisando de sincronização.
        AtomicLong virtuais = new AtomicLong();
        List<Thread> vts = new ArrayList<>();
        for (int i = 0; i < 10_000; i++) vts.add(Thread.ofVirtual().start(virtuais::incrementAndGet));
        for (Thread t : vts) t.join();
        System.out.println("10000 virtual threads: " + virtuais.get());
    }
}
