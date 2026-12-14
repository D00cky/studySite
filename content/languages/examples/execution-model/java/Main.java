// javac gera bytecode (.class); a JVM carrega e inicializa cada classe só no primeiro uso.
import java.io.DataInputStream;

public class Main {
    static class Config {
        static { System.out.println("  [Config inicializada]"); }
        static final String FIXO = "app";          // constante: o javac copia o valor para quem usa
        static final String CALCULADO = calcula(); // só existe depois da inicialização
        static String calcula() { return "app-" + FIXO.length(); }
    }

    public static void main(String[] args) throws Exception {
        System.out.println("main comecou");
        // O .class começa com o número mágico CAFEBABE e a versão do formato.
        try (var in = new DataInputStream(Main.class.getResourceAsStream("Main.class"))) {
            System.out.printf("magic: %X%n", in.readInt());
            int minor = in.readUnsignedShort(), major = in.readUnsignedShort();
            System.out.println("versao do class file: " + major + "." + minor);
        }
        System.out.println("Config.FIXO = " + Config.FIXO);   // não dispara a inicialização
        System.out.println("Config.CALCULADO = " + Config.CALCULADO);
        System.out.println("de novo: " + Config.CALCULADO);   // o bloco static roda uma vez só
    }
}
