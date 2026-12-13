import test from "node:test";
import assert from "node:assert/strict";
import { roadmap, electives, catalog, platform, supplements } from "../roadmap-data.mjs";

test("o mapa distribui cada tópico existente entre um bloco e uma eletiva", () => {
  const assigned = [...roadmap, ...electives].flatMap(({ topics }) => topics);
  assert.equal(new Set(assigned).size, assigned.length);
  assert.deepEqual([...assigned].sort(), Object.keys(catalog.topics).sort());
  for (const block of roadmap) {
    assert.ok(block.topics.includes(block.entry));
    assert.ok(catalog.resources[block.reading]);
    assert.ok(catalog.projects[block.project]);
  }
});

test("os links usam os IDs da plataforma e os pontos complementares da OSSU", () => {
  assert.equal(new URL(platform).protocol, "https:");
  assert.equal(roadmap[0].entry, "terminal-shell");
  assert.equal(roadmap[0].project, "c-task-cli");
  assert.ok(roadmap.some(({ reading }) => reading === "mit-6042j-spring-2015"));
  assert.ok(supplements.some(({ url }) => url.endsWith("#core-ethics")));
  assert.ok(Object.values(catalog.resources).every(({ url }) => new URL(url).protocol === "https:"));
  assert.ok(catalog.projects["task-platform"]);
});

test("a sequência recomendada inclui os pré-requisitos do acervo antes de cada lição", () => {
  const visited = new Set();
  for (const block of roadmap) {
    assert.ok(block.sequence.includes(block.entry));
    for (const id of block.sequence) {
      assert.ok(block.topics.includes(id), id);
      for (const prerequisite of catalog.prerequisites[id]) {
        assert.ok(visited.has(prerequisite), id + " exige " + prerequisite);
      }
      assert.ok(!visited.has(id), id);
      visited.add(id);
    }
  }
});
