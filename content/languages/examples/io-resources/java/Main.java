import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

public class Main {
    record Recurso(String nome) implements AutoCloseable {
        Recurso { System.out.println("abre " + nome); }
        public void close() { System.out.println("fecha " + nome); }
    }

    public static void main(String[] args) throws IOException {
        Path p = Path.of("/tmp/io-recursos.txt");
        BufferedWriter w = Files.newBufferedWriter(p);
        w.write("linha 1\n");
        // BufferedWriter acumula 8192 chars na memória antes de escrever no arquivo.
        System.out.println("antes do flush: " + Files.size(p) + " bytes");
        w.flush();
        System.out.println("depois do flush: " + Files.size(p) + " bytes");
        w.close();

        // try-with-resources fecha na ordem inversa da abertura, antes do catch rodar.
        try (var a = new Recurso("A"); var b = new Recurso("B")) {
            throw new IllegalStateException("falha no meio");
        } catch (IllegalStateException e) {
            System.out.println("catch: " + e.getMessage());
        }
        // Se o close também lançar, essa exceção vira "suprimida" dentro da principal.
        try (AutoCloseable r = () -> { throw new IOException("close falhou"); }) {
            throw new IllegalStateException("corpo falhou");
        } catch (Exception e) {
            System.out.println("principal: " + e.getMessage() + " | suprimida: " + e.getSuppressed()[0].getMessage());
        }
        try (var linhas = Files.lines(p)) {   // Stream que segura um descritor também precisa fechar
            System.out.println("linhas: " + linhas.count());
        }
    }
}
