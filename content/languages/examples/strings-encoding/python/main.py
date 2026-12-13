import unicodedata

# str em Python 3 é uma sequência de code points; bytes é outro tipo.
s = "a\u00e9\U0001F642"  # "a", "é", U+1F642
print("len(str) =", len(s), "(code points)")
print("len(utf-8) =", len(s.encode("utf-8")))
print("len(utf-16-le) =", len(s.encode("utf-16-le")))
print("s[2] = U+%X" % ord(s[2]))  # índice anda por code point, sem pares

# str e bytes não se misturam: é preciso encode/decode explícito.
try:
    "a" + b"b"
except TypeError:
    print("str + bytes -> TypeError")

# Decodificar bytes inválidos: strict (padrão) lança; replace usa U+FFFD.
ruim = b"a\xc3"
try:
    ruim.decode("utf-8")
except UnicodeDecodeError as e:
    print("strict:", e.reason)
print("replace:", ascii(ruim.decode("utf-8", errors="replace")))

# Um caractere visível pode ser mais de um code point.
nfd = "e\u0301"  # "e" + acento combinante
print("len(nfd) =", len(nfd), "| len(NFC) =", len(unicodedata.normalize("NFC", nfd)))
print("nfd == '\\u00e9':", nfd == "\u00e9")
