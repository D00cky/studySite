import java.util.ArrayList;
import java.util.List;

public class Main {
    // Genérico com limite: o compilador garante que T tem compareTo.
    static <T extends Comparable<T>> T maior(List<T> xs) {
        T m = xs.get(0);
        for (T x : xs) if (x.compareTo(m) > 0) m = x;
        return m;
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    public static void main(String[] args) {
        System.out.println("maior: " + maior(List.of(3, 9, 4)) + " | " + maior(List.of("b", "a")));

        List<String> textos = new ArrayList<>();
        List<Integer> numeros = new ArrayList<>();
        // Apagamento (erasure): o argumento de tipo não existe em runtime.
        System.out.println("mesma classe: " + (textos.getClass() == numeros.getClass()));

        // Um raw type deixa entrar o tipo errado sem erro na inserção...
        List cru = textos;
        cru.add(42);
        System.out.println("size: " + textos.size() + " (aceitou um Integer)");
        // ...e a falha aparece longe, no cast que o compilador inseriu na leitura.
        try {
            String s = textos.get(0);
            System.out.println(s);
        } catch (ClassCastException e) {
            System.out.println("ClassCastException na leitura, nao na insercao");
        }

        // Arrays guardam o tipo do elemento em runtime (são reificados) e checam cada escrita.
        Object[] arr = new String[1];
        System.out.println("tipo do array: " + arr.getClass().getSimpleName());

        Object o = 10;       // int não é Object: o compilador insere Integer.valueOf (autoboxing)
        System.out.println("Object o = 10 guarda um: " + o.getClass().getSimpleName());
    }
}
