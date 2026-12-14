import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.StringJoiner;
import java.util.stream.Stream;

public class Main {
    public static void main(String[] args) {
        List<String> log = new ArrayList<>();
        Stream<Integer> s = Stream.of(1, 2, 3, 4, 5, 6)
                .filter(n -> { log.add("f" + n); return n % 2 == 0; })
                .map(n -> { log.add("m" + n); return n * 10; });
        // Nada rodou: operações intermediárias só montam o pipeline.
        System.out.println("antes do terminal: " + log);
        System.out.println("findFirst: " + s.findFirst().orElseThrow());
        // Elemento por elemento, com curto-circuito: parou no primeiro par.
        System.out.println("depois: " + log);
        try {
            s.count();
        } catch (IllegalStateException e) {
            System.out.println("stream reusado: IllegalStateException");
        }
        // Fonte infinita: só termina por causa do limit.
        System.out.println("potencias: " + Stream.iterate(1, n -> n * 2).limit(6).toList());

        // for-each é açúcar para iterator(), hasNext() e next().
        Iterable<Integer> tres = () -> new Iterator<>() {
            int i = 0;
            public boolean hasNext() { return i < 3; }
            public Integer next() { return i++; }
        };
        StringJoiner j = new StringJoiner(" ");
        for (int n : tres) j.add("" + n);
        for (int n : tres) j.add("" + n);   // cada for pede um iterador novo
        System.out.println("dois for-each: " + j);
    }
}
