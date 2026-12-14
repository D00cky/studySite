# Gate dos exemplos de linguagem

Executa cada `example` de `content/languages/concepts/*.yaml` e compara o stdout **exato** com `expectedOutput`. O formato está em `content/languages/FORMAT.md`. O Maven valida só a estrutura; quem executa é este gate.

```fish
tools/examples/check.sh                  # conteúdo real (content/languages)
tools/examples/check.sh caminho/raiz     # outra raiz com concepts/ e examples/
tools/examples/selftest.sh               # fixtures com resultado conhecido
```

Precisa de Docker. Se der `permission denied`: `echo "tools/examples/check.sh" | newgrp docker`. Variáveis: `EXAMPLES_TIMEOUT` (segundos por etapa, padrão 30) e `EXAMPLES_IMAGE` (tag da imagem).

## O que cada exemplo enfrenta

- Um contêiner por conceito/linguagem: `--network none`, raiz `--read-only`, `content/languages` montado read-only, usuário 65534, `--cap-drop ALL`, limites de memória, PIDs e CPU.
- `run` roda via `sh -c` no diretório do exemplo (read-only). Só `/tmp` é gravável (tmpfs), então o C compila com `-o /tmp/main`.
- TypeScript: antes do `run`, passa por `tsc --strict --noEmit --erasableSyntaxOnly --moduleDetection force` (módulo ES). Depois roda com `node main.ts` (type stripping).
- Falha quando:
  - o stdout difere (o diff mostra cada linha com `repr`, deixando visíveis espaços e `\n`);
  - o código de saída é diferente de 0;
  - estoura o timeout;
  - o YAML está incompleto ou o `example` fica fora de `examples/<id>/<lang>/`;
  - existe um diretório de exemplo sem entrada no YAML;
  - há um `package.json` com `"type"` no caminho do exemplo.
- `notApplicable` aparece como PULADO.
- Exit 0 só se nada falhar.

## Toolchains (fixadas no `Dockerfile`, só linux/amd64)

| Ferramenta | Versão |
|---|---|
| Base | `python:3.14.11-slim-trixie` (por digest) |
| Python | 3.14.11 (PyYAML 6.0.3 para o runner) |
| gcc (também como `cc`) | 14.2.0 (`gcc-14=14.2.0-19`, Debian 13) |
| Java | Temurin 25.0.5.1+2 (JDK copiado de `eclipse-temurin:25.0.5.1_2-jdk-noble`, por digest) |
| Node | 24.24.0 (tarball oficial com ICU completo, SHA256 conferido) |
| TypeScript | 7.0.2, `@types/node` 24.19.5 |

Quando o Debian tirar uma versão do apt do mirror, o build falha de propósito. Atualize o `ARG` e rode `selftest.sh` e `check.sh` de novo, porque o `expectedOutput` pode depender da versão.

## Arquivos

- `Dockerfile`: as toolchains.
- `runner.py`: roda dentro do contêiner; lista os casos e executa um caso.
- `check.sh`: orquestra os contêineres e imprime o resumo.
- `selftest.sh` e `fixtures/`: casos `ok`, `wrong-output`, `type-error`, `timeout`, `writes-cwd`, `orphan` e `package-json`.
