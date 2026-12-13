public class Main {
    sealed interface Forma { double area(); default String nome() { return "forma"; } }
    record Ret(double a, double b) implements Forma {
        public double area() { return a * b; }
        public String nome() { return "retangulo"; }
    }
    record Tri(double a, double b) implements Forma {
        public double area() { return a * b / 2; }
    }

    static class Base { static String s() { return "Base.s"; } String m() { return "Base.m"; } }
    static class Filha extends Base { static String s() { return "Filha.s"; } String m() { return "Filha.m"; } }

    // Sobrecarga: escolhida na compilação pelo tipo ESTÁTICO do argumento.
    static String descreve(Object o) { return "descreve(Object)"; }
    static String descreve(String s) { return "descreve(String)"; }

    @SuppressWarnings("static-access")
    public static void main(String[] args) {
        for (Forma f : new Forma[] {new Ret(2, 3), new Tri(2, 3)})
            System.out.println(f.nome() + ": " + f.area());   // dispatch pela classe real do objeto

        Base b = new Filha();
        System.out.println("b.m(): " + b.m());                // método de instância: runtime
        System.out.println("b.s(): " + b.s());                // static: decidido pelo tipo declarado
        Object o = "texto";
        System.out.println("o = \"texto\": " + descreve(o));  // sobrecarga: compilação

        // switch com padrões: dispatch pela forma; sealed deixa o compilador checar todos os casos.
        Forma f = new Tri(1, 1);
        String r = switch (f) {
            case Ret x -> "ret " + x.a();
            case Tri t -> "tri " + t.area();
        };
        System.out.println("switch: " + r);
    }
}
