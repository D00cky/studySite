import { roadmap, electives, catalog, platform, supplements } from "./roadmap-data.mjs";

const topicPath = (id) => platform + "/topicos/" + id;
const projectPath = (id) => platform + "/projetos/" + id;
const link = (url, label, className = "") =>
  `<a class="${className}" href="${url}" target="_blank" rel="noopener">${label}</a>`;
const topicLink = (id) => link(topicPath(id), catalog.topics[id]);
const topicList = (ids, ordered = false) => {
  const element = ordered ? "ol" : "ul";
  return `<${element} class="topic-list">${ids.map((id) => `<li>${topicLink(id)}</li>`).join("")}</${element}>`;
};

function blockView(block, index) {
  const { sequence } = block;
  const further = block.topics.filter((id) => !sequence.includes(id));
  return `<li class="roadmap-row" id="${block.id}">
    <span class="step" aria-hidden="true">${index + 1}</span>
    <details class="block" name="roadmap-block" ${index === 0 ? "open" : ""}>
      <summary>
        <span><strong>${block.title}</strong><small>${block.summary}</small></span>
        <span class="chevron" aria-hidden="true"></span>
      </summary>
      <div class="block-body">
        <dl class="picks">
          <div><dt>Comece por</dt><dd>${topicLink(block.entry)}</dd></div>
          <div><dt>Referência</dt><dd>${link(catalog.resources[block.reading].url, block.readingLabel)}${block.readingNote ? `<small>${block.readingNote}</small>` : ""}</dd></div>
          <div><dt>Projeto do acervo</dt><dd>${link(projectPath(block.project), catalog.projects[block.project])}</dd></div>
        </dl>
        <details class="sequence">
          <summary>Ver sequência e tópicos do bloco</summary>
          ${topicList(sequence, true)}
          <h3>Mais tópicos</h3>
          ${topicList(further)}
        </details>
      </div>
    </details>
  </li>`;
}

function render() {
  document.getElementById("roadmap").innerHTML = `
    <section aria-labelledby="core-heading">
      <h2 id="core-heading">Trilha principal</h2>
      <ol class="map">${roadmap.map(blockView).join("")}</ol>
    </section>
    <section class="final-project" aria-labelledby="project-heading">
      <div><h2 id="project-heading">Projeto de conclusão</h2><p>Integre código, API, persistência e operação em uma plataforma de processamento de tarefas.</p></div>
      ${link(projectPath("task-platform"), "Abrir projeto", "action")}
    </section>
    <div class="extensions">
      <details class="block"><summary><span><strong>Eletivas do StudySite</strong><small>Java, frontend, linguagens e programação de sistemas.</small></span><span class="chevron" aria-hidden="true"></span></summary>
      <div class="block-body elective-grid">
        ${electives.map((branch) => `<div><h3>${branch.title}</h3>${topicList(branch.topics)}</div>`).join("")}
      </div></details>
      <details class="block"><summary><span><strong>Complementos pela OSSU</strong><small>Cálculo, ética, paradigmas, computação gráfica e machine learning.</small></span><span class="chevron" aria-hidden="true"></span></summary>
      <div class="block-body elective-grid">
        ${supplements.map((item) => `<div><h3>${link(item.url, item.title)}</h3><p>${item.summary}</p></div>`).join("")}
      </div></details>
    </div>`;
}

const oldPracticeRoutes = new Set(["hoje", "trilha", "sessao", "revisao", "revisoes", "registro", "metodo"]);
if (oldPracticeRoutes.has(location.hash.slice(1).split("/")[0])) {
  location.replace("./pratica.html" + location.hash);
} else {
  render();
  const initialBlock = roadmap.find(({ id }) => location.hash === "#" + id);
  if (initialBlock) {
    const row = document.getElementById(initialBlock.id);
    row.querySelector("details").open = true;
    row.scrollIntoView();
  }
}
