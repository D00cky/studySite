public class Main {
    public static void main(String[] args) {
        // Como em C: divisão inteira trunca para zero e o resto tem o sinal do dividendo.
        System.out.println("7/2 = " + 7 / 2 + " | -7/2 = " + -7 / 2 + " | -7%2 = " + -7 % 2);
        System.out.println("floorDiv(-7,2) = " + Math.floorDiv(-7, 2) + " | floorMod(-7,2) = " + Math.floorMod(-7, 2));

        // Overflow de int é definido: dá a volta em complemento de dois, sem aviso.
        System.out.println("MAX_VALUE + 1 = " + (Integer.MAX_VALUE + 1));
        try {
            Math.addExact(Integer.MAX_VALUE, 1);
        } catch (ArithmeticException e) {
            System.out.println("addExact: " + e.getMessage());
        }

        // int * int continua int e estoura ANTES de ser guardado no long.
        long errado = 30 * 24 * 60 * 60 * 1000;
        long certo = 30L * 24 * 60 * 60 * 1000;
        System.out.println("30 dias em ms: " + errado + " vs " + certo);

        // Divisão inteira por zero lança; em double dá Infinity.
        int zero = Integer.parseInt("0");
        try {
            System.out.println(1 / zero);
        } catch (ArithmeticException e) {
            System.out.println("1/0: " + e.getMessage());
        }
        System.out.println("1.0/0 = " + 1.0 / zero);
        System.out.println("0.1 + 0.2 = " + (0.1 + 0.2));

        // Conversão para tipo menor descarta os bits altos.
        System.out.println("(byte) 200 = " + (byte) 200 + " | (int) 3.99 = " + (int) 3.99);
    }
}
