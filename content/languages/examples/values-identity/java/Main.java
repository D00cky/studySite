import java.util.Objects;

public class Main {
    record Ponto(int x, int y) {} // record gera equals/hashCode por valor

    public static void main(String[] args) {
        // Primitivos: == compara valores.
        int a = 1000, b = 1000;
        System.out.println("int a == b: " + (a == b));

        // Referências: == compara identidade (mesmo objeto); equals compara valor.
        String s1 = new String("abc");
        String s2 = new String("abc");
        System.out.println("s1 == s2: " + (s1 == s2));
        System.out.println("s1.equals(s2): " + s1.equals(s2));

        // Autoboxing: Integer.valueOf reaproveita objetos de -128 a 127 (cache).
        Integer i1 = 127, i2 = 127;
        Integer j1 = 128, j2 = 128;
        System.out.println("Integer 127 == 127: " + (i1 == i2));
        System.out.println("Integer 128 == 128: " + (j1 == j2));
        System.out.println("Integer 128 equals: " + j1.equals(j2));

        // Classe comum herda equals de Object (identidade); record compara campos.
        Object o1 = new Object(), o2 = new Object();
        System.out.println("Object equals: " + o1.equals(o2));
        System.out.println("record equals: " + new Ponto(1, 2).equals(new Ponto(1, 2)));
        System.out.println("Objects.equals(null, null): " + Objects.equals(null, null));
    }
}
