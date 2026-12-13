import { roadmap, electives, catalog, platform, supplements } from "./roadmap-data.mjs";
import { organizeTopics, mountConnections } from "./roadmap-graph.mjs";

const blocks = [...roadmap, ...electives];
const panel = document.getElementById("graph-panel");
const areas = document.getElementById("areas");
const topicPath = (id) => platform + "/topicos/" + id;
const projectPath = (id) => platform + "/projetos/" + id;
const link = (url, label, className = "") =>
  `<a class="${className}" href="${url}" target="_blank" rel="noopener">${label}</a>`;
const topicLink = (id) => link(topicPath(id), catalog.topics[id]);
const oldPracticeRoutes = new Set(["hoje", "trilha", "sessao", "revisao", "revisoes", "registro", "metodo"]);
let disconnect = () => {};

function renderAreas() {
  const areaLink = ({ id, title }) => `<li><a href="#${id}" data-area="${id}">${title}</a></li>`;
  areas.innerHTML = `
    <h2 id="areas-heading">Trilha principal</h2>
    <ul>${roadmap.map(areaLink).join("")}</ul>
    <h2>Eletivas</h2>
    <ul>${electives.map(areaLink).join("")}</ul>`;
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
  return `<li><a href="${topicPath(id)}" class="topic-node ${id === block.entry ? "start-node" : ""}" data-topic="${id}" target="_blank" rel="noopener" aria-describedby="requires-${id}">
      <strong>${catalog.topics[id]}</strong>${notes ? `<small>${notes}</small>` : ""}
    </a><span class="visually-hidden" id="requires-${id}">${prerequisites.length ? "Pré-requisitos: " + prerequisites.join("; ") : "Sem pré-requisitos no acervo."}</span></li>`;
}

function renderGraph(block) {
  disconnect();
  const graph = organizeTopics(block.topics, catalog.prerequisites);
  const columns = Math.max(...graph.levels.map((level) => level.length));
  const external = new Set(graph.external.map(({ topic }) => topic));
  const summary = block.summary ?? "Tópicos da especialização e seus pré-requisitos.";
  const prerequisites = graph.external.length ? `
    <details class="requirements" id="other-areas"><summary>Pré-requisitos de outras áreas</summary>
      <dl>${graph.external.map(({ topic, prerequisites }) =>
        `<div><dt>${catalog.topics[topic]}</dt><dd>${prerequisites.map(topicLink).join(" · ")}</dd></div>`
      ).join("")}</dl>
    </details>` : "";
  panel.innerHTML = `
    <header class="graph-header">
      <h2 id="graph-heading" tabindex="-1">${block.title}</h2>
      <p>${summary}</p>
    </header>
    <div class="legend" aria-label="Como ler o mapa">
      <span><b aria-hidden="true">↓</b> Estude o tópico de origem primeiro</span>
      <span><b aria-hidden="true">▭ ▭</b> Na mesma linha, em paralelo após cumprir os pré-requisitos</span>
      ${external.size ? '<a href="#other-areas" id="show-requirements">Ver pré-requisitos de outras áreas</a>' : ""}
    </div>
    <div class="graph-scroll" tabindex="0" role="region" aria-label="Mapa de tópicos com rolagem horizontal quando necessário">
      <div class="topic-chart" style="--columns:${columns}">
        <svg class="connections" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
          <defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto" markerUnits="userSpaceOnUse"><path d="M 0 0 L 6 3 L 0 6 Z" fill="context-stroke"/></marker></defs><g></g>
        </svg>
        ${graph.levels.map((level) => `<ul class="graph-level">${level.map((id) => nodeView(id, block, external)).join("")}</ul>`).join("")}
      </div>
    </div>
    ${prerequisites}
    ${block.reading ? `<dl class="picks">
      <div><dt>Referência</dt><dd>${link(catalog.resources[block.reading].url, block.readingLabel)}${block.readingNote ? `<small>${block.readingNote}</small>` : ""}</dd></div>
      <div><dt>Projeto do acervo</dt><dd>${link(projectPath(block.project), catalog.projects[block.project])}</dd></div>
    </dl>` : ""}`;
  disconnect = mountConnections(panel.querySelector(".topic-chart"), graph);

  panel.querySelector("#show-requirements")?.addEventListener("click", (event) => {
    event.preventDefault();
    const details = panel.querySelector("#other-areas");
    details.open = true;
    details.querySelector("summary").focus();
  });
}

function showArea(focus = false) {
  const hash = location.hash.slice(1);
  if (oldPracticeRoutes.has(hash.split("/")[0])) {
    location.replace("./pratica.html" + location.hash);
    return;
  }
  const block = blocks.find(({ id }) => id === hash) ?? roadmap[0];
  for (const area of areas.querySelectorAll("[data-area]")) {
    if (area.dataset.area === block.id) area.setAttribute("aria-current", "location");
    else area.removeAttribute("aria-current");
  }
  renderGraph(block);
  if (focus && hash === block.id) panel.querySelector("h2").focus();
}

renderAreas();
showArea();
window.addEventListener("hashchange", () => showArea(true));
