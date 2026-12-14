#!/usr/bin/env python3
"""Roda DENTRO do contêiner do gate (sem rede, raiz read-only, conteúdo montado read-only).

  runner.py list <raiz>                  -> uma linha TSV por conceito/linguagem: id, lang, acao, detalhe
  runner.py run  <raiz> <conceito> <lang> -> executa o exemplo e compara o stdout exato

Formato lido de <raiz>/concepts/<id>.yaml:
  languages.<lang>.{example, run, expectedOutput} ou languages.<lang>.notApplicable
(contrato em content/languages/FORMAT.md). `example` é o caminho, relativo à raiz, de um
arquivo em examples/<id>/<lang>/. `run` roda com esse diretório como cwd, que está montado
read-only: o exemplo só consegue escrever em /tmp (tmpfs).
"""

import difflib
import json
import os
import signal
import subprocess
import sys
import time
from pathlib import Path

import yaml

LANGS = ("c", "java", "javascript", "typescript", "python")
TIMEOUT = float(os.environ.get("EXAMPLES_TIMEOUT", "30"))


def load(root: Path, concept: str) -> dict:
    data = yaml.safe_load((root / "concepts" / f"{concept}.yaml").read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("o arquivo não é um mapa YAML")
    return data


def cmd_list(root: Path) -> int:
    concepts_dir = root / "concepts"
    if not concepts_dir.is_dir():
        print(f"-\t-\terror\tdiretório {concepts_dir} não existe")
        return 0
    covered = set()
    for path in sorted(concepts_dir.glob("*.yaml")):
        cid = path.stem
        try:
            data = load(root, cid)
        except Exception as e:  # YAML quebrado vira falha do gate, não traceback
            print(f"{cid}\t-\terror\tYAML inválido: {one_line(e)}")
            continue
        if data.get("id", cid) != cid:
            print(f"{cid}\t-\terror\tid '{data.get('id')}' difere do nome do arquivo")
        langs = data.get("languages")
        if not isinstance(langs, dict) or not langs:
            print(f"{cid}\t-\terror\tsem o mapa 'languages'")
            continue
        for lang, entry in langs.items():
            covered.add((cid, lang))
            if lang not in LANGS:
                print(f"{cid}\t{lang}\terror\tlinguagem desconhecida (use {', '.join(LANGS)})")
            elif not isinstance(entry, dict):
                print(f"{cid}\t{lang}\terror\tentrada não é um mapa")
            elif "notApplicable" in entry:
                print(f"{cid}\t{lang}\tskip\tnotApplicable: {one_line(entry['notApplicable'])}")
            else:
                missing = [k for k in ("example", "run", "expectedOutput") if not isinstance(entry.get(k), str)]
                if missing:
                    print(f"{cid}\t{lang}\terror\tfalta {', '.join(missing)}")
                else:
                    print(f"{cid}\t{lang}\trun\t")
    # Exemplo no disco sem entrada no YAML: código que ninguém verifica.
    examples_dir = root / "examples"
    if examples_dir.is_dir():
        for d in sorted(p for p in examples_dir.glob("*/*") if p.is_dir()):
            cid, lang = d.parent.name, d.name
            if (cid, lang) in covered:
                continue
            if not (concepts_dir / f"{cid}.yaml").is_file():
                print(f"{cid}\t{lang}\terror\texamples/{cid}/{lang}/ existe, mas concepts/{cid}.yaml não existe")
            else:
                print(f"{cid}\t{lang}\terror\texamples/{cid}/{lang}/ existe, mas concepts/{cid}.yaml não tem '{lang}'")
    return 0


def example_dir(root: Path, cid: str, lang: str, entry: dict) -> Path:
    expected_dir = (root / "examples" / cid / lang).resolve()
    example = (root / entry["example"].strip()).resolve()
    if example.parent != expected_dir:
        raise GateError(f"example '{entry['example']}' fora de examples/{cid}/{lang}/")
    if not example.is_file():
        raise GateError(f"example '{entry['example']}' não existe")
    # "type" num package.json do caminho muda como o Node e o tsc tratam .js/.ts (CJS x ESM).
    for d in (expected_dir, *expected_dir.parents):
        pkg = d / "package.json"
        if pkg.is_file() and "type" in (json.loads(pkg.read_text(encoding="utf-8")) or {}):
            raise GateError(f"package.json com \"type\" em {pkg.relative_to(root.resolve())}: o exemplo não pode depender dele")
        if d == root.resolve():
            break
    return expected_dir


def cmd_run(root: Path, cid: str, lang: str) -> int:
    entry = load(root, cid)["languages"][lang]
    started = time.monotonic()
    try:
        src = example_dir(root, cid, lang, entry)
        if lang == "typescript":
            ts_files = sorted(str(p.relative_to(src)) for p in src.rglob("*.ts"))
            # Sem tsconfig: módulo ES (como o Node trata um .ts com import/await no topo).
            check = [
                "tsc", "--strict", "--noEmit", "--erasableSyntaxOnly", "--allowImportingTsExtensions",
                "--target", "esnext", "--module", "esnext", "--moduleResolution", "bundler",
                "--moduleDetection", "force", "--skipLibCheck",
                "--typeRoots", "/opt/ts/node_modules/@types", "--types", "node", *ts_files,
            ]
            res = execute(check, src)
            if res.returncode != 0:
                raise GateError("tsc --strict --noEmit recusou o código", res.stdout + res.stderr)
        res = execute(["sh", "-c", entry["run"]], src)
        expected = entry["expectedOutput"]
        if res.returncode != 0:
            raise GateError(f"`{entry['run']}` saiu com código {res.returncode}", tail(res.stderr or res.stdout))
        if res.stdout != expected:
            raise GateError("stdout diferente do expectedOutput", diff("expectedOutput", expected, "stdout real", res.stdout))
    except GateError as e:
        print(f"FALHOU\t{e.message}")
        if e.detail:
            print(indent(e.detail))
        return 1
    print(f"OK\t{time.monotonic() - started:.1f}s")
    return 0


class GateError(Exception):
    def __init__(self, message: str, detail: str = ""):
        super().__init__(message)
        self.message = message
        self.detail = detail


def execute(argv, cwd: Path) -> subprocess.CompletedProcess:
    # Sessão própria: no timeout mata o grupo inteiro (o `sh -c` e os filhos, como o node).
    proc = subprocess.Popen(argv, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                            stdin=subprocess.DEVNULL, start_new_session=True)
    try:
        out, err = proc.communicate(timeout=TIMEOUT)
    except subprocess.TimeoutExpired:
        os.killpg(proc.pid, signal.SIGKILL)
        proc.communicate()
        raise GateError(f"tempo esgotado ({TIMEOUT:g}s) em `{' '.join(argv)}`")
    return subprocess.CompletedProcess(argv, proc.returncode, out, err)


def diff(a_name: str, a: str, b_name: str, b: str) -> str:
    # keepends + repr deixa visível espaço sobrando e falta de \n no fim.
    lines = difflib.unified_diff(
        [repr(l) for l in a.splitlines(keepends=True)],
        [repr(l) for l in b.splitlines(keepends=True)],
        a_name, b_name, lineterm="", n=2)
    return "\n".join(lines)


def tail(text: str, n: int = 20) -> str:
    return "\n".join(text.rstrip().splitlines()[-n:])


def indent(text: str) -> str:
    return "\n".join("    | " + l for l in text.rstrip().splitlines())


def one_line(value) -> str:
    return " ".join(str(value).split())


def main() -> int:
    if len(sys.argv) == 3 and sys.argv[1] == "list":
        return cmd_list(Path(sys.argv[2]))
    if len(sys.argv) == 5 and sys.argv[1] == "run":
        return cmd_run(Path(sys.argv[2]), sys.argv[3], sys.argv[4])
    print(__doc__, file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
