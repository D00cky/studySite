import java.lang.reflect.Field;
import loja.Caixa;

public class Main {
    public static void main(String[] args) throws Exception {
        System.out.println("main comecou");
        Caixa c = new Caixa();           // primeiro uso: a classe é carregada e inicializada aqui
        c.registra(10);
        c.registra(5);
        System.out.println("total(): " + c.total());
        // c.total = 0;    não compila: private
        // c.registros++;  não compila: package-private, e Main está em outro pacote

        // A checagem de acesso também existe em runtime, na reflexão.
        Field f = Caixa.class.getDeclaredField("total");
        try {
            f.get(c);
        } catch (IllegalAccessException e) {
            System.out.println("reflexao sem setAccessible: IllegalAccessException");
        }
        f.setAccessible(true);           // permitido: mesmo módulo (o unnamed module do classpath)
        System.out.println("com setAccessible: " + f.getInt(c));

        // Módulos do JDK não abrem seus pacotes: a reflexão é barrada (encapsulamento forte).
        Field v = String.class.getDeclaredField("value");
        try {
            v.setAccessible(true);
        } catch (RuntimeException e) {
            System.out.println("java.base nao abre java.lang: " + e.getClass().getSimpleName());
        }
        new Caixa();                     // o bloco static não roda de novo
        System.out.println("fim");
    }
}
