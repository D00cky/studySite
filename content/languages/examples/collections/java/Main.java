import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        // Array: tamanho fixo, checagem de limites na execução.
        int[] fixo = new int[3];
        try { fixo[3] = 1; }
        catch (ArrayIndexOutOfBoundsException e) { System.out.println("array: fora dos limites"); }

        // Arrays são covariantes: String[] pode ser visto como Object[]...
        Object[] objs = new String[1];
        try { objs[0] = 42; } // ...e o erro só aparece na execução
        catch (ArrayStoreException e) { System.out.println("covariancia: ArrayStoreException"); }

        // ArrayList: array interno que cresce sozinho.
        List<Integer> lista = new ArrayList<>(List.of(1, 2));
        lista.add(3);
        System.out.println("ArrayList: " + lista);

        // List.of é imutável: qualquer escrita lança.
        try { List.of(1, 2).set(0, 9); }
        catch (UnsupportedOperationException e) { System.out.println("List.of: imutavel"); }

        // Arrays.asList é uma visão de tamanho fixo sobre o array: escreve através dele.
        String[] base = {"a", "b"};
        List<String> visao = Arrays.asList(base);
        visao.set(0, "z");
        System.out.println("base[0] apos visao.set: " + base[0]);
        try { visao.add("c"); }
        catch (UnsupportedOperationException e) { System.out.println("asList.add: tamanho fixo"); }

        // List.copyOf copia para uma lista imutável e independente.
        List<String> copia = List.copyOf(visao);
        base[1] = "y";
        System.out.println("copia: " + copia + ", visao: " + visao);
    }
}
