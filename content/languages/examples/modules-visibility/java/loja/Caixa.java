package loja;

// public: visível em qualquer pacote. Sem modificador: só dentro do pacote `loja`.
public class Caixa {
    static { System.out.println("  [loja.Caixa inicializada]"); }

    private int total;     // só esta classe
    int registros;         // package-private: classes do pacote `loja`

    public void registra(int valor) { total += valor; registros++; }

    public int total() { return total; }
}
