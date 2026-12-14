# Formato: conceitos de linguagem

Trilhas por linguagem comparam **um mecanismo** entre C, Java, JavaScript, TypeScript e Python. O foco é o que muda na semântica, não na sintaxe. O progresso continua no tópico ligado (`topics`); este conteúdo não tem estado próprio no banco.

## Arquivos

```
content/languages/
  tracks.yaml                       # uma trilha por linguagem
  concepts/<concept-id>.yaml        # um conceito por arquivo
  examples/<concept-id>/<lang>/     # um exemplo executável por linguagem
```

## `concepts/<id>.yaml`

| Campo | Tipo | Regra |
|---|---|---|
| `id` | kebab-case | igual ao nome do arquivo; estável (vira ID referenciado) |
| `title` | texto | PT-BR |
| `mechanism` | light markdown | a base comum aos cinco, em PT-BR |
| `topics` | lista de IDs | ≥ 1; cada um existe em `content/topics/*.yaml` |
| `compareQuestions` | lista de textos | 2–4 perguntas que obrigam a comparar linguagens |
| `languages` | mapa | exatamente as chaves `c`, `java`, `javascript`, `typescript`, `python` |

Cada entrada de `languages` é **uma** das formas:

- **aplicável:** `semantics`, `pitfall`, `example`, `run`, `expectedOutput` (todos obrigatórios, não vazios);
- **não aplicável:** só `notApplicable: <motivo>` (nenhum outro campo).

| Campo | Regra |
|---|---|
| `semantics` | o que muda no mecanismo nessa linguagem (light markdown) |
| `pitfall` | o erro típico que o mecanismo provoca (light markdown) |
| `example` | caminho do arquivo, relativo a `content/languages/`, dentro de `examples/<concept-id>/<lang>/` |
| `run` | comando `sh -c` executado com o diretório do `example` como cwd; só pode escrever em `/tmp`; sem rede |
| `expectedOutput` | stdout exato (bloco `\|`, que termina em uma única quebra de linha); stderr é ignorado |

## `tracks.yaml`

Lista com uma trilha por linguagem: `id` (`c`, `java`, `javascript`, `typescript`, `python`), `title`, `toolchain` (nota curta: versão mínima e como roda) e `concepts` (IDs de conceito, na ordem de estudo; sem repetição, todos existentes). Um conceito só entra na trilha de uma linguagem para a qual ele não é `notApplicable`.

## Regras dos exemplos

- ≤ 40 linhas, comentários em PT-BR, sem dependências fora da biblioteca padrão.
- Determinístico: a mesma saída em toda execução. Concorrência só imprime depois de `join`/`await`, ou usa ordem definida pela especificação (microtasks antes de timers).
- stdout só em ASCII, para não depender do locale do container (texto não ASCII sai como código, por exemplo `U+00E9`).
- TypeScript usa só sintaxe apagável (roda com `node main.ts`, Node ≥ 22.18) e precisa passar em `tsc --noEmit --strict --erasableSyntaxOnly`; o Node não checa tipos.
- O Maven valida só a estrutura (campos, IDs, caminho existente). Quem executa e compara o stdout é o gate em `tools/examples/`.
