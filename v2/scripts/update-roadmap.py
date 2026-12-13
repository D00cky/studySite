"""Indexa as referências do roadmap a partir do currículo original."""
import json
import re
import sys
from pathlib import Path

import yaml

V2 = Path(__file__).resolve().parents[1]
CONTENT = V2.parent / "content"


def read_yaml(paths):
    return {
        item["id"]: item
        for path in paths
        for item in yaml.safe_load(path.read_text(encoding="utf-8"))
    }


def with_prerequisites(roots, prerequisites):
    ordered = {}
    visiting = set()

    def visit(topic):
        if topic in ordered:
            return
        if topic in visiting:
            raise ValueError(f"Ciclo de pré-requisitos em {topic}.")
        visiting.add(topic)
        for requirement in prerequisites[topic]:
            visit(requirement)
        visiting.remove(topic)
        ordered[topic] = None

    for topic in roots:
        visit(topic)
    return ordered


def build():
    plan = json.loads((V2 / "roadmap-plan.json").read_text(encoding="utf-8"))
    stages = read_yaml([CONTENT / "stages.yaml"])
    topics = read_yaml(sorted((CONTENT / "topics").glob("*.yaml")))
    resources = read_yaml([CONTENT / "resources.yaml", *sorted((CONTENT / "resources").glob("*.yaml"))])
    projects = read_yaml([CONTENT / "projects.yaml", *sorted((CONTENT / "projects").glob("*.yaml"))])

    buckets = {stage: [] for stage in stages}
    for topic_id, topic in topics.items():
        buckets[topic["stage"]].append(topic_id)

    assigned = []
    for group in plan["roadmap"] + plan["electives"]:
        group["topics"] = [topic for stage in group.pop("stages") for topic in buckets[stage]]
        assigned.extend(group["topics"])
        if "entry" in group and not {group["entry"], *group["essentials"]} <= set(group["topics"]):
            raise ValueError(f'Tópico destacado fora do bloco {group["title"]}')
    if sorted(assigned) != sorted(topics):
        raise ValueError("Cada tópico do acervo deve pertencer a um único bloco.")

    prerequisites = {key: topic.get("prerequisites", []) for key, topic in topics.items()}
    roots = [key for block in plan["roadmap"] for key in (block["entry"], *block.pop("essentials"))]
    ordered = with_prerequisites(roots, prerequisites)
    visited = set()
    for block in plan["roadmap"]:
        block_topics = set(block["topics"])
        block["sequence"] = [key for key in ordered if key in block_topics]
        for key in block["sequence"]:
            if not set(prerequisites[key]) <= visited:
                raise ValueError(f"Pré-requisito de {key} deve estar neste bloco ou em um anterior.")
            visited.add(key)

    project_ids = {block["project"] for block in plan["roadmap"]}
    reading_ids = {block["reading"] for block in plan["roadmap"]}
    platform = re.search(r"\*\*Endereço:\*\* (https://[^\s]+)", (V2.parent / "deploy/README.md").read_text(encoding="utf-8"))
    if not platform:
        raise ValueError("Endereço publicado ausente do guia de deploy.")

    catalog = {
        "topics": {key: value["title"] for key, value in topics.items()},
        "prerequisites": {key: prerequisites[key] for key in ordered},
        "projects": {key: projects[key]["title"] for key in sorted(project_ids)},
        "resources": {
            key: {field: resources[key][field] for field in ("title", "url")}
            for key in sorted(reading_ids)
        },
    }
    exports = {"platform": platform[1], **plan, "catalog": catalog}
    return "// Gerado por scripts/update-roadmap.py a partir de content/.\n" + "\n".join(
        f"export const {name} = {json.dumps(value, ensure_ascii=False, indent=2)};"
        for name, value in exports.items()
    ) + "\n"


output = V2 / "roadmap-data.mjs"
data = build()
if "--check" in sys.argv:
    if not output.exists() or output.read_text(encoding="utf-8") != data:
        sys.exit("roadmap-data.mjs está desatualizado. Rode scripts/update-roadmap.py.")
else:
    output.write_text(data, encoding="utf-8")
