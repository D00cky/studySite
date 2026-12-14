import java.nio.charset.StandardCharsets;

public class Main {
    public static void main(String[] args) {
        // A API de String expõe unidades UTF-16 (char tem 16 bits).
        String s = "a\u00E9\uD83D\uDE42"; // "a", "é", U+1F642 (par substituto)
        System.out.println("length() = " + s.length() + " (unidades UTF-16)");
        System.out.println("codePointCount = " + s.codePointCount(0, s.length()));
        System.out.println("bytes UTF-8 = " + s.getBytes(StandardCharsets.UTF_8).length);
        System.out.println("bytes UTF-16BE = " + s.getBytes(StandardCharsets.UTF_16BE).length);

        // charAt(2) devolve metade de um par substituto, não um caractere.
        System.out.printf("charAt(2) = U+%04X, isHighSurrogate = %b%n",
                (int) s.charAt(2), Character.isHighSurrogate(s.charAt(2)));
        System.out.printf("codePointAt(2) = U+%X%n", s.codePointAt(2));

        // substring por índice de char pode partir o par ao meio.
        String metade = s.substring(0, 3);
        byte[] b = metade.getBytes(StandardCharsets.UTF_8);
        System.out.printf("substring(0,3) em UTF-8 termina em %02X (o '?' de substituicao)%n", b[b.length - 1]);

        // Decodificar bytes com o charset errado não lança: produz texto errado.
        byte[] utf8 = "\u00E9".getBytes(StandardCharsets.UTF_8);
        String errado = new String(utf8, StandardCharsets.ISO_8859_1);
        System.out.println("UTF-8 lido como Latin-1: " + errado.length() + " chars");
    }
}
