import test from "node:test";
import assert from "node:assert/strict";
import { organizeAreas, organizeTopics } from "../roadmap-graph.mjs";
import { roadmap, electives, catalog } from "../roadmap-data.mjs";

test("tópicos independentes ficam na mesma linha de precedência do mapa", () => {
  const graph = organizeTopics(["root", "a", "b", "join"], { root: [], a: ["root"], b: ["root"], join: ["a", "b", "external"] });
  assert.deepEqual(graph.levels, [["root"], ["a", "b"], ["join"]]);
  assert.deepEqual(graph.edges, [
    { from: "root", to: "a" }, { from: "root", to: "b" },
    { from: "a", to: "join" }, { from: "b", to: "join" },
  ]);
  assert.deepEqual(graph.external, [{ topic: "join", prerequisites: ["external"] }]);
});

test("todos os tópicos do acervo têm grafo, destinos válidos e pré-requisitos preservados", () => {
  assert.deepEqual(Object.keys(catalog.prerequisites).sort(), Object.keys(catalog.topics).sort());
  for (const block of [...roadmap, ...electives]) {
    const graph = organizeTopics(block.topics, catalog.prerequisites);
    assert.deepEqual(graph.levels.flat().sort(), [...block.topics].sort());
    const ranks = new Map(graph.levels.flatMap((level, rank) => level.map((id) => [id, rank])));
    for (const { from, to } of graph.edges) assert.ok(ranks.get(from) < ranks.get(to));
    for (const { prerequisites } of graph.external) {
      assert.ok(prerequisites.every((id) => Object.hasOwn(catalog.topics, id)));
    }
  }
});

test("dependências redundantes ficam na lista de requisitos sem duplicar caminhos no desenho", () => {
  const graph = organizeTopics(["a", "b", "c"], { a: [], b: ["a"], c: ["a", "b"] });
  assert.deepEqual(graph.edges, [{ from: "a", to: "b" }, { from: "b", to: "c" }]);
});

test("o mapa único deriva as conexões do tópico de entrada de cada área", () => {
  const blocks = [...roadmap, ...electives];
  const map = organizeAreas(blocks, catalog.prerequisites);
  assert.deepEqual(map.levels.flat().sort(), blocks.map(({ id }) => id).sort());
  assert.ok(map.levels.some((level) => level.includes("memoria") && level.includes("frontend")));
  assert.ok(map.levels.some((level) => level.includes("algoritmos") && level.includes("redes")));
  assert.ok(map.levels.some((level) => level.includes("bancos") && level.includes("engenharia")));
  assert.ok(map.parents.distribuidos.includes("redes"));
  assert.ok(!map.parents.distribuidos.includes("bancos"));
  assert.ok(map.parents.sistemas.includes("memoria"));
});
