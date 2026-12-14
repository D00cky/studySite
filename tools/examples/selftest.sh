#!/usr/bin/env bash
# Self-test do gate: cada fixture tem um resultado conhecido (passa ou falha por um motivo).
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
fixtures="$here/fixtures"
falhas=0

# esperado: "pass" ou "fail"; trecho: texto que precisa aparecer na saída
caso() {
    local nome="$1" esperado="$2" trecho="$3"
    shift 3
    local saida status
    saida="$(env "$@" "$here/check.sh" "$fixtures/$nome" 2>&1)"
    status=$?
    local ok=1
    if [[ "$esperado" == pass && $status -ne 0 ]]; then ok=0; fi
    if [[ "$esperado" == fail && $status -eq 0 ]]; then ok=0; fi
    if ! grep -qF -- "$trecho" <<<"$saida"; then ok=0; fi
    if [[ $ok -eq 1 ]]; then
        echo "selftest OK     $nome (exit $status, contém \"$trecho\")"
    else
        echo "selftest FALHOU $nome (esperado $esperado contendo \"$trecho\"; exit $status)"
        sed 's/^/    | /' <<<"$saida"
        falhas=$((falhas + 1))
    fi
}

caso ok           pass "6 ok, 1 pulado, 0 falharam"
caso wrong-output fail "stdout diferente"
caso type-error   fail "tsc --strict"
caso timeout      fail "tempo esgotado" EXAMPLES_TIMEOUT=3
caso writes-cwd   fail "Read-only file system"
caso orphan       fail "concepts/demo-orphan.yaml não existe"
caso package-json fail "package.json com \"type\""

if [[ $falhas -gt 0 ]]; then
    echo "selftest: $falhas caso(s) falharam"
    exit 1
fi
echo "selftest: todos os casos passaram"
