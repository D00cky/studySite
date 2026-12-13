export function organizeTopics(topics, prerequisites) {
  const inBlock = new Set(topics);
  const local = new Map(topics.map((topic) => [topic, prerequisites[topic].filter((id) => inBlock.has(id))]));
  const ranks = new Map();
  const ancestors = new Map();
  const visiting = new Set();

  function visit(topic) {
    if (ranks.has(topic)) return;
    if (visiting.has(topic)) throw new Error("Ciclo no mapa: " + topic);
    visiting.add(topic);
    const parents = local.get(topic);
    parents.forEach(visit);
    ranks.set(topic, Math.max(-1, ...parents.map((parent) => ranks.get(parent))) + 1);
    ancestors.set(topic, new Set(parents.flatMap((parent) => [parent, ...ancestors.get(parent)])));
    visiting.delete(topic);
  }

  const levels = [];
  const edges = [];
  const external = [];
  for (const topic of topics) {
    visit(topic);
    (levels[ranks.get(topic)] ??= []).push(topic);
    const parents = local.get(topic);
    for (const parent of parents) {
      if (parents.some((other) => ancestors.get(other).has(parent))) continue;
      edges.push({ from: parent, to: topic });
    }
    const outside = prerequisites[topic].filter((id) => !inBlock.has(id));
    if (outside.length) external.push({ topic, prerequisites: outside });
  }
  return { levels, edges, external };
}

export function organizeAreas(blocks, prerequisites) {
  const areasByTopic = new Map(blocks.flatMap(({ id, topics }) => topics.map((topic) => [topic, id])));
  const parents = Object.fromEntries(blocks.map(({ id, entry }) => [
    id, [...new Set(prerequisites[entry].map((topic) => areasByTopic.get(topic)).filter((area) => area && area !== id))],
  ]));
  return { ...organizeTopics(blocks.map(({ id }) => id), parents), parents };
}

export function mountConnections(chart, graph) {
  const svg = chart.querySelector(":scope > svg");
  const wires = svg.querySelector("g");
  const marker = svg.querySelector("marker").id;
  const entries = [...chart.querySelectorAll("[data-node]")].filter((node) => node.closest("[data-chart]") === chart);
  const nodes = new Map(entries.map((node) => [node.dataset.node, node]));
  const order = new Map(graph.levels.flatMap((level, index) => level.map((id) => [id, index])));
  const neighbors = new Map([...nodes.keys()].map((topic) => [topic, new Set()]));
  const paths = graph.edges.map((edge) => {
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("marker-end", `url(#${marker})`);
    wires.append(path);
    neighbors.get(edge.from).add(edge.to);
    neighbors.get(edge.to).add(edge.from);
    return { ...edge, path };
  });
  let focus = null;
  let pointer = null;

  function highlight() {
    const topic = focus ?? pointer;
    chart.classList.toggle("has-active", Boolean(topic));
    for (const [id, node] of nodes) {
      node.classList.toggle("is-related", id === topic || Boolean(topic && neighbors.get(topic).has(id)));
    }
    for (const { from, to, path } of paths) path.classList.toggle("is-related", from === topic || to === topic);
  }

  function draw() {
    const bounds = chart.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    svg.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
    const metrics = new Map([...nodes].map(([id, node]) => {
      const rect = node.getBoundingClientRect();
      return [id, {
        x: rect.left + rect.width / 2 - bounds.left,
        top: rect.top - bounds.top,
        bottom: rect.bottom - bounds.top,
      }];
    }));
    let leftLane = 0;
    let rightLane = 0;
    for (const { from, to, path } of paths) {
      const start = metrics.get(from);
      const end = metrics.get(to);
      const finish = end.top - 4;
      const expandedLevel = chart.classList.contains("area-map") && finish - start.bottom > 100;
      if (order.get(to) === order.get(from) + 1 && !expandedLevel) {
        const middle = (start.bottom + finish) / 2;
        path.setAttribute("d", `M ${start.x} ${start.bottom} C ${start.x} ${middle} ${end.x} ${middle} ${end.x} ${finish}`);
      } else {
        const useLeft = start.x + end.x <= bounds.width;
        const lane = useLeft ? 8 + (leftLane++ % 4) * 4 : bounds.width - 8 - (rightLane++ % 4) * 4;
        path.setAttribute("d", `M ${start.x} ${start.bottom} V ${start.bottom + 13} H ${lane} V ${finish - 10} H ${end.x} V ${finish}`);
      }
    }
  }

  for (const [id, node] of nodes) {
    node.addEventListener("focus", () => { focus = id; highlight(); });
    node.addEventListener("blur", () => { focus = null; highlight(); });
    node.addEventListener("pointerenter", () => { pointer = id; highlight(); });
    node.addEventListener("pointerleave", () => { pointer = null; highlight(); });
  }

  const observer = new ResizeObserver(draw);
  observer.observe(chart);
  draw();

}
