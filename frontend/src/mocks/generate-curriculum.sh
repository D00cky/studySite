#!/usr/bin/env bash
# Regera src/mocks/curriculum.json a partir de content/, usando o CurriculumLoader do backend.
# Compila só o pacote curriculum (e ApiException) num diretório temporário, então não depende
# de backend/target nem de banco. Rode de frontend/: npm run mock:curriculum
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../.." && pwd)"
src="$root/backend/src/main/java/br/dev/studysite"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Classpath do backend (Jackson 3, YAML, Spring) resolvido pelo próprio Maven.
(cd "$root/backend" && ./mvnw -q dependency:build-classpath -Dmdep.outputFile="$work/cp.txt")
cp="$(cat "$work/cp.txt")"

javac -d "$work/classes" -cp "$cp" \
  "$src/common/ApiException.java" \
  "$src/curriculum/Model.java" \
  "$src/curriculum/Curriculum.java" \
  "$src/curriculum/CurriculumLoader.java" \
  "$src/curriculum/CurriculumValidator.java" \
  "$src/curriculum/Overlay.java"

java -cp "$cp:$work/classes" "$here/GenerateCurriculum.java" "$root/content" "$here/curriculum.json"
