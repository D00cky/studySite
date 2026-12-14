#!/usr/bin/env bash
# Gate dos exemplos de linguagem: roda cada example de concepts/*.yaml num contêiner isolado
# (sem rede, raiz e conteúdo read-only, só /tmp gravável em tmpfs, timeout) e compara o stdout exato.
#
#   tools/examples/check.sh [dir]     dir = raiz com concepts/ e examples/ (padrão: content/languages)
#
# Variáveis: EXAMPLES_IMAGE (tag da imagem), EXAMPLES_TIMEOUT (segundos por etapa, padrão 30).
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root_arg="${1:-$here/../../content/languages}"
if [[ ! -d "$root_arg" ]]; then
    echo "check.sh: diretório não encontrado: $root_arg" >&2
    exit 2
fi
root="$(cd "$root_arg" && pwd)"
image="${EXAMPLES_IMAGE:-studysite-examples:local}"
timeout_s="${EXAMPLES_TIMEOUT:-30}"

# Build com cache: só refaz camadas se o Dockerfile ou o runner.py mudarem.
if ! build_log="$(docker build -q -t "$image" "$here" 2>&1)"; then
    echo "$build_log" >&2
    echo "check.sh: falha ao construir a imagem $image" >&2
    exit 2
fi

sandbox=(
    docker run --rm --network none --read-only
    --user 65534:65534 --cap-drop ALL --security-opt no-new-privileges
    --memory 768m --pids-limit 256 --cpus 2
    --tmpfs /tmp:rw,exec,size=128m,uid=65534,gid=65534,mode=1777
    -e "EXAMPLES_TIMEOUT=$timeout_s"
    -v "$root:/content:ro"
)

listing="$("${sandbox[@]}" "$image" python3 /gate/runner.py list /content)"

ok=0; skipped=0; failed=0
while IFS=$'\t' read -r concept lang action detail; do
    [[ -z "$concept" ]] && continue
    label="$(printf '%-36s' "$concept/$lang")"
    case "$action" in
        skip)
            echo "$label PULADO  $detail"; skipped=$((skipped + 1)) ;;
        error)
            echo "$label FALHOU  $detail"; failed=$((failed + 1)) ;;
        run)
            name="studysite-example-$$-$RANDOM"
            # Timeout externo de segurança (o interno, no runner, é por etapa).
            set +e
            result="$(timeout --kill-after=5 $((timeout_s * 2 + 30)) \
                "${sandbox[@]}" --name "$name" "$image" python3 /gate/runner.py run /content "$concept" "$lang" 2>&1)"
            status=$?
            set -e
            if [[ $status -eq 124 || $status -eq 137 ]]; then
                docker rm -f "$name" >/dev/null 2>&1 || true
                result=$'FALHOU\ttempo esgotado no contêiner'
            fi
            first="${result%%$'\n'*}"
            verdict="${first%%$'\t'*}"
            info="${first#*$'\t'}"
            if [[ $status -eq 0 && "$verdict" == OK ]]; then
                echo "$label OK      $info"; ok=$((ok + 1))
            else
                echo "$label FALHOU  $info"
                [[ "$result" == *$'\n'* ]] && echo "${result#*$'\n'}"
                failed=$((failed + 1))
            fi
            ;;
    esac
done <<<"$listing"

echo
echo "Resumo: $ok ok, $skipped pulado, $failed falharam ($root)"
[[ $failed -eq 0 ]]
