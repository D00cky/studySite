import { modules, sessions, continuations } from "./curriculum.mjs";
import { blank, restore, updateDraft, complete, currentSession, dueReviews, rateReview } from "./study.mjs";

const key = "studysite.v2";
const main = document.querySelector("main");
const notice = document.querySelector("#notice");
const pages = { hoje: "Hoje", trilha: "Trilha", revisoes: "Revisões", registro: "Registro", metodo: "Método", sessao: "Sessão", revisao: "Revisão" };
const stepNames = ["Prever", "Construir e observar", "Registrar evidência"];
const formatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "short" });
let state = blank();

function message(text) {
  notice.textContent = text;
  notice.hidden = !text;
}

try {
  state = restore(localStorage.getItem(key));
} catch {
  message("O progresso local não pôde ser carregado. Você pode estudar e exportar os registros desta sessão.");
}

function save(nextState) {
  state = nextState;
  try {
    localStorage.setItem(key, JSON.stringify(state));
    if (notice.dataset.storage) {
      message("");
      delete notice.dataset.storage;
    }
  } catch {
    notice.dataset.storage = "true";
    message("O navegador não conseguiu salvar o progresso. Exporte os registros antes de fechar esta página.");
  }
}

const escape = (value = "") => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

const go = (id) => "#sessao/" + id;
const dateLabel = (date) => formatter.format(new Date(date + "T00:00:00Z"));
const eyebrow = (text) => '<p class="eyebrow">' + escape(text) + '</p>';
const link = (href, label, kind = "secondary") => '<a class="button ' + kind + '" href="' + href + '">' + escape(label) + '<span aria-hidden="true"> →</span></a>';
const title = (heading, description) => `<header class="page-intro"><h1>${heading}</h1><p>${description}</p></header>`;
const sourceLink = ({ name, url, section, purpose }) => `<div class="reading"><span class="reading-icon" aria-hidden="true">▤</span><div>${eyebrow("Leitura de apoio · até 5 min")}<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(name)} ↗</a><p>${escape(section)}</p><p>${escape(purpose)}</p></div></div>`;

function moduleRows() {
  return modules.map((module, index) => {
    const done = module.sessions.filter(({ id }) => state.completed[id]).length;
    return `<a class="module-row" href="#trilha/${module.id}">
      <span class="module-number">${String(index + 1).padStart(2, "0")}</span>
      <div><strong>${module.title}</strong><span>${module.tags}</span></div>
      <small>${done}/${module.sessions.length}</small><span class="module-arrow" aria-hidden="true">→</span>
    </a>`;
  }).join("");
}

function dashboard() {
  const active = currentSession(state);
  const currentModule = active && modules.find(({ id }) => id === active.moduleId);
  const count = Object.keys(state.completed).length;
  const due = dueReviews(state);
  const latest = Object.values(state.completed).at(-1);
  const position = active && currentModule.sessions.findIndex(({ id }) => id === active.id) + 1;
  const activeStep = active && state.drafts[active.id]?.step;
  const resume = active && Object.hasOwn(state.drafts, active.id);
  return `
    <div class="page-intro dashboard-intro"><h1>O que vamos<br>construir hoje<span>?</span></h1><p>Fundamentos de computação em um projeto que cresce com você.</p></div>
    <div class="dashboard-grid">
      <section class="hero" aria-labelledby="next-title">
        <div class="hero-content">
          ${eyebrow(active ? "Próxima sessão" : "Trilha inicial concluída")}
          <h2 id="next-title">${active?.title ?? "Continue investigando"}</h2>
          <p>${active?.summary ?? "Você registrou evidências em todas as sessões. Recupere o que aprendeu ou escolha um aprofundamento."}</p>
          <div class="hero-meta"><span>◷ ${active ? "25 min" : count + " sessões"}</span>${currentModule ? '<span>' + escape(currentModule.title) + ' · ' + position + '/' + currentModule.sessions.length + '</span>' : ""}</div>
          ${active ? link(go(active.id), resume ? "Retomar sessão" : "Iniciar sessão", "primary") : link("#trilha", "Ver aprofundamentos", "primary")}
          ${activeStep ? `<small class="resume-step">${stepNames[activeStep]}</small>` : ""}
        </div>
        <div class="hero-terminal" aria-label="Projeto atual">
          <div class="terminal-bar"><span class="terminal-dots" aria-hidden="true">● ● ●</span><span>tarefas / lab</span></div>
          <div class="terminal-body">${active?.id === "compile-run" ? '<code><b>$</b> cc tarefas.c -o tarefas<br><b>$</b> ./tarefas<br><span>tarefas ▌</span></code>' : `<p class="terminal-project">${escape(currentModule?.project ?? "Uma CLI em C que evoluiu até uma API Java.")}</p>`}</div>
        </div>
      </section>
      <aside class="dashboard-aside">
        <section class="panel work-progress" aria-labelledby="work-progress">
          ${eyebrow("Seu progresso")}
          <div class="big-number"><strong id="work-progress">${count}</strong><span> / ${sessions.length} sessões</span></div>
          <progress max="${sessions.length}" value="${count}" aria-label="Sessões com evidência"></progress>
          <p>Sessões com evidência registrada</p>
        </section>
        <section class="panel review-panel" aria-labelledby="review-panel-title">
          ${eyebrow("Recuperação ativa")}
          <h2 id="review-panel-title">${due.length ? due.length + (due.length === 1 ? " revisão disponível" : " revisões disponíveis") : "Revisões em dia"}</h2>
          <p>${due.length ? "Tente recuperar o raciocínio antes de conferir." : "As revisões ficam disponíveis na data agendada."}</p>
          <a class="text-link" href="#revisoes">Ver revisões <span aria-hidden="true">→</span></a>
        </section>
      </aside>
      <section class="roadmap-preview" aria-labelledby="roadmap-title">
        <div class="section-head"><h2 id="roadmap-title">Sua trilha</h2><a class="text-link" href="#trilha">Ver trilha completa <span aria-hidden="true">→</span></a></div>
        <div class="module-list">${moduleRows()}</div>
      </section>
      <aside class="dashboard-aside lower-aside">
        <section class="panel project-panel"><span class="project-icon" aria-hidden="true">⌘</span>${eyebrow(latest ? "Nota de retomada" : "Projeto da trilha")}<h2>${latest ? "Próxima ação anotada" : "CLI de tarefas"}</h2><p>${escape(latest?.next ?? "Do primeiro executável ao armazenamento, à interface web e à API.")}</p><a class="text-link" href="#${latest ? 'registro' : 'trilha'}">${latest ? "Abrir registro" : "Ver marcos do projeto"} <span aria-hidden="true">→</span></a></section>
      </aside>
    </div>`;
}

function roadmap(activeModuleId) {
  return title("Trilha de fundamentos", "Seis módulos. Um projeto que começa no terminal e chega a uma API Java.") +
    `<div class="module-curriculum">${modules.map((module, index) => `<details class="panel module-details" id="mod-${module.id}" ${module.id === activeModuleId || (!activeModuleId && module.id === currentSession(state)?.moduleId) ? "open" : ""}>
      <summary><span class="module-number">${String(index + 1).padStart(2, "0")}</span><span><strong>${module.title}</strong><small>${module.tags}</small></span><span class="details-arrow" aria-hidden="true">⌄</span></summary>
      <div class="module-content"><p>${module.project}</p><div class="lesson-list">${module.sessions.map((item) => `<a href="${go(item.id)}"><strong>${item.title}</strong><span>${state.completed[item.id] ? "Evidência registrada" : state.drafts[item.id] ? "Em andamento" : "25 min"} <span aria-hidden="true">→</span></span></a>`).join("")}</div>
      <p class="checkpoint"><strong>Critério de saída</strong> ${module.checkpoint}</p></div>
    </details>`).join("")}</div>
    <section class="continuations"><div class="section-head"><h2>Aprofundamentos</h2></div><div class="continuation-grid">${continuations.map((item) => `<article class="panel"><h3>${item.title}</h3><p>${item.topics}</p><p>${item.practice}</p><small>Base sugerida · ${item.prerequisites}</small></article>`).join("")}</div></section>`;
}

function field(name, label, value, placeholder, rows = 3) {
  return `<label class="entry">${label}<textarea name="${name}" rows="${rows}" maxlength="12000" required placeholder="${escape(placeholder)}">${escape(value)}</textarea></label>`;
}

function sessionView(id) {
  const session = sessions.find((item) => item.id === id);
  if (!session) return missing("Sessão indisponível", "#trilha", "Abrir trilha");
  const done = state.completed[id];
  const draft = state.drafts[id] ?? {};
  const step = draft.step ?? 0;
  const workModule = modules.find(({ id: moduleId }) => moduleId === session.moduleId);
  return `<a class="text-link back" href="#trilha/${workModule.id}">← ${workModule.title}</a>
    ${title(session.title, session.summary)}
    ${done ? completedSession(session, done) : `
    <ol class="steps" aria-label="Etapas da sessão">${stepNames.map((name, position) => `<li ${position === step ? 'aria-current="step"' : ""}><span>${position + 1}</span> ${name}</li>`).join("")}</ol>
    <section class="panel work-card">
      <form id="session-form" data-id="${id}" data-step="${step}">
        ${sessionStep(session, step, draft)}
        <p class="form-error" role="alert" hidden></p>
        <div class="actions">${step ? '<button type="button" class="button secondary" data-action="previous">Voltar</button>' : ""}<button class="button primary" type="submit">${["Começar a prática", "Registrar o que observei", "Salvar evidência"][step]} <span aria-hidden="true">→</span></button></div>
      </form>
    </section>`}`;
}

function sessionStep(session, step, draft) {
  if (step === 0) return `${eyebrow("3 min · recuperação e previsão")}<h2>${session.prediction}</h2>${field("prediction", "Minha previsão", draft.prediction, "Escreva sua hipótese antes de rodar ou consultar a fonte.")}`;
  if (step === 1) return `${eyebrow("20 min · leitura e prática")}<h2>Rode o experimento</h2><p>${session.practice}</p>
    ${session.setup ? `<details class="setup"><summary>Preparar o laboratório</summary><p>${session.setup}</p></details>` : ""}
    ${session.command ? `<pre class="command"><code>${escape(session.command)}</code></pre>` : ""}
    ${sourceLink(session.source)}
    <div class="hints">${session.hints.map((hint, index) => `<details><summary>Pista ${index + 1}</summary><p>${hint}</p></details>`).join("")}</div>
    <p class="checkpoint"><strong>O que demonstrar</strong> ${session.criterion}</p>`;
  return `${eyebrow("2 min · fechamento")}<h2>Compare a previsão com o resultado</h2>
    <blockquote>${escape(draft.prediction)}</blockquote>
    ${field("observation", "Comando, entrada e resultado observado", draft.observation, "Registre a saída, o teste ou o link do commit com o que observou.", 4)}
    ${field("explanation", "O que explica o resultado?", draft.explanation, "Compare o resultado com a previsão e explique o mecanismo.")}
    ${field("next", "Próxima ação", draft.next, "Deixe um passo pequeno para retomar na próxima sessão.", 2)}`;
}

function completedSession(session, done) {
  const next = currentSession(state);
  return `<section class="panel work-card">
    ${eyebrow("Evidência registrada · " + dateLabel(done.date))}<h2>Seu experimento</h2>
    ${entryDetails(done)}
    ${sourceLink(session.source)}
    <div class="actions">${link(next ? go(next.id) : "#trilha", next ? "Ir para a próxima sessão" : "Abrir trilha", "primary")}${link("#revisoes", "Ver revisões")}</div>
  </section>`;
}

function entryDetails(entry) {
  return `<dl class="evidence-list">${[["Previsão", "prediction"], ["Observação", "observation"], ["Explicação", "explanation"], ["Próxima ação", "next"]].map(([label, name]) => `<dt>${label}</dt><dd>${escape(entry[name])}</dd>`).join("")}</dl>`;
}

function reviewsPage() {
  const due = dueReviews(state);
  const dueIds = new Set(due.map(({ id }) => id));
  const planned = sessions.filter(({ id }) => state.reviews[id]?.due && !dueIds.has(id))
    .sort((first, second) => state.reviews[first.id].due.localeCompare(state.reviews[second.id].due));
  const finished = sessions.filter(({ id }) => state.reviews[id]?.due === null);
  return title("Revisões", "Recupere o raciocínio de memória e só então compare com a referência.") + `
    <section class="panel work-card"><h2>Para fazer hoje</h2>${due.length ? `<div class="lesson-list">${due.map((item) => `<a href="#revisao/${item.id}"><strong>${item.title}</strong><span>Iniciar revisão →</span></a>`).join("")}</div>` : "<p>Nenhuma revisão disponível hoje. Uma sessão com evidência entra na fila para o dia seguinte.</p>"}</section>
    ${planned.length ? `<section class="panel work-card"><h2>Agendadas</h2><ul class="schedule">${planned.map((item) => `<li><span>${item.title}</span><time datetime="${state.reviews[item.id].due}">${dateLabel(state.reviews[item.id].due)}</time></li>`).join("")}</ul></section>` : ""}
    ${finished.length ? `<section class="panel work-card"><h2>Ciclos encerrados</h2><ul>${finished.map(({ title }) => '<li>' + title + '</li>').join("")}</ul></section>` : ""}`;
}

function reviewView(id) {
  const session = dueReviews(state).find((item) => item.id === id);
  if (!session) return missing("Revisão indisponível agora", "#revisoes", "Abrir revisões");
  return `<a class="text-link back" href="#revisoes">← Revisões</a>
    ${title(session.title, "Responda com suas palavras antes de conferir.")}
    <section class="panel work-card"><h2>${session.recall}</h2>
    <form id="review-form" data-id="${id}">
      ${field("response", "Minha resposta", "", "Explique de memória.")}
      <p class="form-error" role="alert" hidden></p>
      <button class="button primary" type="submit">Conferir resposta <span aria-hidden="true">→</span></button>
      <div class="review-answer" hidden><h3>Compare com a referência</h3><p>${session.answer}</p><div class="actions"><button class="button primary" type="button" data-action="pass">Lembrei o essencial</button><button class="button secondary" type="button" data-action="retry">Quero tentar amanhã</button></div></div>
    </form></section>`;
}

function journal() {
  const entries = Object.entries(state.completed).reverse();
  return title("Registro de estudo", "Releia as previsões, os experimentos e as ações que você deixou para retomar.") + `
    <div class="actions journal-actions"><button type="button" class="button secondary" data-action="export">Exportar registros (.json)</button></div>
    ${entries.length ? entries.map(([id, entry]) => `<details class="panel work-card journal-entry"><summary><strong>${sessions.find((item) => item.id === id).title}</strong><time datetime="${entry.date}">${dateLabel(entry.date)}</time></summary>${entryDetails(entry)}<a class="text-link" href="${go(id)}">Abrir sessão →</a></details>`).join("") : '<section class="panel work-card"><h2>Seu registro começa com um experimento</h2><p>Ao salvar a primeira evidência, ela aparece aqui.</p>' + link("#hoje", "Escolher uma sessão") + '</section>'}`;
}

function method() {
  return title("Como estudar", "Uma pergunta observável, uma mudança executável e uma evidência por sessão.") + `
    <div class="method-grid">
      <section class="panel work-card"><h2>Uma sessão de 25 minutos</h2>
        <ol class="method-list"><li><strong>3 min · Prever</strong><p>Recupere a ideia anterior e escreva o que espera observar.</p></li><li><strong>5 min · Consultar</strong><p>Abra o trecho indicado para responder à dúvida que impede a tentativa.</p></li><li><strong>15 min · Construir</strong><p>Digite, rode e varie uma condição. Se travar, abra uma pista por vez. Redigite um exemplo curto quando precisar ver o padrão e depois altere o comportamento.</p></li><li><strong>2 min · Registrar</strong><p>Compare o que aconteceu com a previsão. Guarde a saída e anote o próximo passo.</p></li></ol>
      </section>
      <section class="panel work-card"><h2>Ritmo da semana</h2><p>Em semana corrida, faça duas sessões de 25 minutos em dias diferentes. Com 90 minutos, acrescente uma segunda variação ao laboratório. Se só couberem 10 minutos, rode o último exemplo e deixe uma nota para retomar.</p><p>O ritmo é seu. Se parar por uns dias, retome pela última evidência ou pela revisão disponível.</p><h3>Pistas e IA</h3><p>Faça uma tentativa manual. Para destravar, peça uma pista sobre o próximo passo, uma explicação do erro ou uma pergunta para testar sua hipótese.</p></section>
      <section class="panel work-card"><h2>Revisão espaçada</h2><p>A primeira revisão abre no dia seguinte. Ao lembrar o essencial, a próxima abre sete dias depois. Se precisar de mais prática, tente de novo no dia seguinte. O ciclo termina com duas recuperações bem-sucedidas.</p><p><a class="text-link" href="https://www.aft.org/sites/default/files/media/2014/dunlosky.pdf#page=2" target="_blank" rel="noopener noreferrer">Dunlosky · Recuperação ativa e prática distribuída ↗</a></p></section>
      <section class="panel work-card"><h2>Como as fontes entram na trilha</h2><p>Cada sessão escolhe uma seção que responde à pergunta do laboratório. Resolva a tarefa, confira o critério de saída e consulte os aprofundamentos quando o projeto pedir.</p><p>Seus rascunhos e evidências ficam neste navegador. Você pode baixar uma cópia em Registro.</p></section>
    </div>`;
}

function missing(heading, href, label) {
  return title(heading, "Use a navegação para retomar o estudo.") + link(href, label, "primary");
}

function render(focus = false) {
  const [route, detail] = location.hash.slice(1).split("/");
  const page = Object.hasOwn(pages, route) ? route : "hoje";
  const selected = page === "sessao" ? "trilha" : page === "revisao" ? "revisoes" : page;
  document.title = pages[page] + " · StudySite";
  document.querySelector("#breadcrumb").textContent = pages[page];
  document.querySelectorAll("[data-nav]").forEach((item) => {
    if (item.dataset.nav === selected) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  const views = { hoje: dashboard, trilha: roadmap, sessao: sessionView, revisoes: reviewsPage, revisao: reviewView, registro: journal, metodo: method };
  main.innerHTML = views[page](detail);
  if (focus) {
    main.focus();
    window.scrollTo(0, 0);
    if (page === "trilha" && detail) document.getElementById("mod-" + detail)?.scrollIntoView({ block: "nearest" });
  }
}

function report(form, text) {
  const error = form.querySelector(".form-error");
  error.textContent = text;
  error.hidden = !text;
}

main.addEventListener("input", ({ target }) => {
  if (target.form?.id !== "session-form" || !target.name) return;
  const draft = updateDraft(state, target.form.dataset.id, { [target.name]: target.value });
  save(draft);
});

main.addEventListener("submit", (event) => {
  const form = event.target;
  if (!["session-form", "review-form"].includes(form.id)) return;
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(form));
  const id = form.dataset.id;
  if (!Object.values(fields).every((value) => value.trim())) {
    report(form, "Preencha a resposta antes de avançar.");
    return;
  }
  if (form.id === "review-form") {
    form.elements.response.readOnly = true;
    form.querySelector('[type="submit"]').hidden = true;
    form.querySelector(".review-answer").hidden = false;
    report(form, "");
    form.querySelector('[data-action="pass"]').focus();
    return;
  }
  const step = Number(form.dataset.step);
  if (step < 2) {
    save(updateDraft(state, id, { ...fields, step: step + 1 }));
  } else {
    try {
      save(complete(state, id, { ...state.drafts[id], ...fields }));
    } catch (error) {
      report(form, error.message);
      return;
    }
  }
  render(true);
});

main.addEventListener("click", ({ target }) => {
  const button = target.closest("button[data-action]");
  if (!button) return;
  const { action } = button.dataset;
  if (action === "export") {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "studysite-registros.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const form = button.form;
  const id = form.dataset.id;
  if (action === "previous") {
    save(updateDraft(state, id, { step: Number(form.dataset.step) - 1 }));
    render(true);
    return;
  }
  try {
    save(rateReview(state, id, action, form.elements.response.value));
    location.hash = "revisoes";
  } catch (error) {
    report(form, error.message);
  }
});

document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
  main.scrollIntoView();
});
window.addEventListener("hashchange", () => render(true));
render();
