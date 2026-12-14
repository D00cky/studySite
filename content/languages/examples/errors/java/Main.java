import java.io.IOException;

public class Main {
    // Checked: o compilador obriga quem chama a tratar ou declarar (throws).
    static String le(String nome) throws IOException {
        if (nome.isEmpty()) throw new IOException("nome vazio");
        return "conteudo de " + nome;
    }

    // Unchecked (RuntimeException): nada obriga a tratar.
    static int idade(String s) { return Integer.parseInt(s); }

    public static void main(String[] args) {
        try {
            System.out.println(le("a.txt"));
            System.out.println(le(""));
            System.out.println("nao chega aqui");
        } catch (IOException e) {
            System.out.println("checked: " + e.getMessage());
        } finally {
            System.out.println("finally roda sempre");
        }

        try {
            idade("doze");
        } catch (NumberFormatException e) {
            System.out.println("unchecked: " + e.getClass().getSimpleName());
        }

        // Encadeamento: a causa original fica preservada em getCause().
        try {
            try { idade("x"); }
            catch (NumberFormatException e) { throw new IllegalStateException("config invalida", e); }
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage() + " <- " + e.getCause().getClass().getSimpleName());
        }
    }
}
