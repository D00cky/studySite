import { roadmap, electives, catalog, platform, supplements } from "./roadmap-data.mjs";
import { organizeAreas, organizeTopics, mountConnections } from "./roadmap-graph.mjs";

const blocks = [...roadmap, ...electives];
const byId = new Map(blocks.map((block) => [block.id, block]));
const electiveIds = new Set(electives.map(({ id }) => id));
const overview = document.getElementById("overview");
const topicPath = (id) => platform + "/topicos/" + id;
const projectPath = (id) => platform + "/projetos/" + id;
const link = (url, label, className = "") =>
  `<a class="${className}" href="${url}" target="_blank" rel="noopener">${label}</a>`;
const topicLink = (id) => link(topicPath(id), catalog.topics[id]);
const oldPracticeRoutes = new Set(["hoje", "trilha", "sessao", "revisao", "revisoes", "registro", "metodo"]);

function connectionLayer(id) {
  return `<svg class="connections" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <defs><marker id="arrow-${id}" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto" markerUnits="userSpaceOnUse"><path d="M 0 0 L 6 3 L 0 6 Z" fill="context-stroke"/></marker></defs><g></g>
  </svg>`;
}

function areaCard(id, parents) {
  const block = byId.get(id);
  const requirements = parents[id].map((key) => byId.get(key).title);
  return `<li><button class="area-node ${electiveIds.has(id) ? "elective-node" : ""}" id="area-${id}" data-node="${id}"
      type="button" aria-expanded="false" aria-controls="topics-${id}" aria-describedby="area-req-${id}">
      ${electiveIds.has(id) ? '<small class="elective-label">Eletiva</small>' : ""}
      <strong>${block.title}</strong>
      <span class="chevron" aria-hidden="true"></span>
    </button>
    <span class="area-parents ${requirements.length ? "" : "visually-hidden"}" id="area-req-${id}">${requirements.length ? "Base para começar: " + requirements.join(", ") : "Ponto de partida do currículo."}</span></li>`;
}

function renderOverview() {
  const map = organizeAreas(blocks, catalog.prerequisites);
  overview.innerHTML = `
    <header class="graph-header">
      <h2 id="overview-heading">Mapa do currículo</h2>
      <p>Expanda uma área para ver os tópicos e abrir as lições.</p>
      <div class="legend" aria-label="Como ler o mapa">
        <span><b aria-hidden="true">↓</b> As conexões indicam a base para começar cada área</span>
        <span><b aria-hidden="true">▭ ▭</b> Áreas na mesma faixa podem começar em paralelo após essa base</span>
      </div>
    </header>
    <div class="area-map" data-chart>
      ${connectionLayer("overview")}
      ${map.levels.map((level) => `<div class="area-level" data-level>
        <ul class="area-row">${level.map((id) => areaCard(id, map.parents)).join("")}</ul>
        ${level.map((id) => `<section class="area-details" id="topics-${id}" aria-labelledby="area-${id}" hidden></section>`).join("")}
      </div>`).join("")}
    </div>`;
  const areaMap = overview.querySelector(".area-map");
  mountConnections(areaMap, map);
  areaMap.addEventListener("click", ({ target }) => {
    const button = target.closest(".area-node");
    if (button) setAreaOpen(button, button.getAttribute("aria-expanded") !== "true");
  });

  document.getElementById("further-study").innerHTML = `
    <section class="final-project" aria-labelledby="project-heading">
      <div><h2 id="project-heading">Projeto de conclusão</h2><p>Integre código, API, persistência e operação em uma plataforma de processamento de tarefas.</p></div>
      ${link(projectPath("task-platform"), "Abrir projeto", "action")}
    </section>
    <details class="block">
      <summary><span><strong>Complementos pela OSSU</strong><small>Cálculo, ética, paradigmas, computação gráfica e machine learning.</small></span><span class="chevron" aria-hidden="true"></span></summary>
      <div class="block-body elective-grid">
        ${supplements.map((item) => `<div><h3>${link(item.url, item.title)}</h3><p>${item.summary}</p></div>`).join("")}
      </div>
    </details>`;
}

function nodeView(id, block, external) {
  const prerequisites = catalog.prerequisites[id].map((key) => catalog.topics[key]);
  const notes = [
    id === block.entry ? "Ponto de partida" : "",
    external.has(id) ? "Depende de outra área" : "",
  ].filter(Boolean).join(" · ");
  return `<li><a href="${topicPath(id)}" class="topic-node ${id === block.entry ? "start-node" : ""}" data-node="${id}" target="_blank" rel="noopener" aria-describedby="requires-${id}">
      <strong>${catalog.topics[id]}</strong>${notes ? `<small>${notes}</small>` : ""}
    </a><span class="visually-hidden" id="requires-${id}">${prerequisites.length ? "Pré-requisitos: " + prerequisites.join("; ") : "Sem pré-requisitos no acervo."}</span></li>`;
}

function renderTopics(panel, block) {
  const graph = organizeTopics(block.topics, catalog.prerequisites);
  const columns = Math.max(...graph.levels.map((level) => level.length));
  const external = new Set(graph.external.map(({ topic }) => topic));
  const prerequisites = graph.external.length ? `
    <details class="requirements"><summary>Pré-requisitos de outras áreas</summary>
      <dl>${graph.external.map(({ topic, prerequisites }) =>
        `<div><dt>${catalog.topics[topic]}</dt><dd>${prerequisites.map(topicLink).join(" · ")}</dd></div>`
      ).join("")}</dl>
    </details>` : "";
  panel.innerHTML = `
    <header class="graph-header">
      <h3>${block.title}</h3>
      ${block.summary ? `<p>${block.summary}</p>` : ""}
    </header>
    <div class="graph-scroll" tabindex="0" role="region" aria-label="Mapa de tópicos de ${block.title}">
      <div class="topic-chart" style="--columns:${columns}" data-chart>
        ${connectionLayer(block.id)}
        ${graph.levels.map((level) => `<ul class="graph-level">${level.map((id) => nodeView(id, block, external)).join("")}</ul>`).join("")}
      </div>
    </div>
    ${prerequisites}
    ${block.reading ? `<dl class="picks">
      <div><dt>Referência</dt><dd>${link(catalog.resources[block.reading].url, block.readingLabel)}${block.readingNote ? `<small>${block.readingNote}</small>` : ""}</dd></div>
      <div><dt>Projeto do acervo</dt><dd>${link(projectPath(block.project), catalog.projects[block.project])}</dd></div>
    </dl>` : ""}`;
  mountConnections(panel.querySelector(".topic-chart"), graph);
}

function setAreaOpen(button, open) {
  const panel = document.getElementById(button.getAttribute("aria-controls"));
  button.setAttribute("aria-expanded", String(open));
  panel.hidden = !open;
  if (open && !panel.firstElementChild) renderTopics(panel, byId.get(button.dataset.node));
}

function openLinkedArea() {
  const hash = location.hash.slice(1);
  if (oldPracticeRoutes.has(hash.split("/")[0])) {
    location.replace("./pratica.html" + location.hash);
    return;
  }
  if (!byId.has(hash)) return;
  const button = document.getElementById("area-" + hash);
  setAreaOpen(button, true);
  button.scrollIntoView({ block: "nearest" });
}

renderOverview();
openLinkedArea();
window.addEventListener("hashchange", openLinkedArea);
