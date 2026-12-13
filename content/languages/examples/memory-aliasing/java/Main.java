import java.util.ArrayList;
import java.util.List;

public class Main {
    // Java sempre passa por valor; para objetos, o valor copiado é a referência.
    static void adiciona(List<String> lista) { lista.add("b"); }      // muta o objeto
    static void reatribui(List<String> lista) { lista = new ArrayList<>(); lista.add("z"); }
    static void incrementa(int n) { n++; }                             // cópia do int

    public static void main(String[] args) {
        int n = 1;
        incrementa(n);
        System.out.println("n = " + n);

        List<String> a = new ArrayList<>(List.of("a"));
        adiciona(a);
        System.out.println("apos adiciona: " + a);
        reatribui(a);
        System.out.println("apos reatribui: " + a);

        // Atribuição copia a referência: b e a são o mesmo objeto (alias).
        List<String> b = a;
        b.add("c");
        System.out.println("a = " + a);

        // Cópia rasa: lista nova, mas os elementos continuam compartilhados.
        List<StringBuilder> orig = List.of(new StringBuilder("x"));
        List<StringBuilder> copia = new ArrayList<>(orig);
        copia.get(0).append("!");
        System.out.println("orig = " + orig + ", mesma lista? " + (orig == copia));
    }
}
