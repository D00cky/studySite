/** Normaliza para busca: sem acentos, minúsculas. */
export function fold(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

export function matches(query: string, ...fields: (string | undefined)[]) {
  const q = fold(query)
  return !q || fields.some((f) => f !== undefined && fold(f).includes(q))
}

/** Texto como frase própria: ganha ponto final só se ainda não terminar em pontuação (evita "?."). */
export function asSentence(text: string) {
  const trimmed = text.trim()
  return /[.?!…:]$/.test(trimmed) ? trimmed : `${trimmed}.`
}
