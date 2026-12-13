import java.util.ArrayList;
import java.util.List;
import java.util.function.IntSupplier;

public class Main {
    static IntSupplier contador() {
        int[] n = {0};          // a lambda captura a referência (final) do array...
        return () -> ++n[0];    // ...e muta o conteúdo, que vive no heap
    }

    public static void main(String[] args) {
        int base = 10;
        IntSupplier soma = () -> base + 1;   // captura o VALOR de base
        // base = 20;  // não compila: variável capturada precisa ser effectively final
        System.out.println("captura: " + soma.getAsInt());

        IntSupplier c1 = contador(), c2 = contador();
        c1.getAsInt();
        c1.getAsInt();
        System.out.println("c1: " + c1.getAsInt() + " | c2: " + c2.getAsInt());

        List<IntSupplier> fs = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            int copia = i;       // `i` muda a cada volta, então não pode ser capturado
            fs.add(() -> copia);
        }
        StringBuilder sb = new StringBuilder();
        for (IntSupplier f : fs) sb.append(f.getAsInt());
        System.out.println("laco: " + sb);

        int x = 1;
        {
            int y = x + 1;       // `int x = 2;` aqui não compilaria: Java proíbe sombrear local
            System.out.println("bloco: y = " + y);
        }
        // System.out.println(y);  // não compila: y só existe no bloco
    }
}
