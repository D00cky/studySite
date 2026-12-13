import { sessions } from "./curriculum.mjs";

const ids = new Set(sessions.map(({ id }) => id));
const workFields = ["prediction", "observation", "explanation", "next"];
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const hasText = (value) => typeof value === "string" && value.trim().length > 0;
const fieldValues = (source) => Object.fromEntries(workFields.map((key) => [key, source[key]?.trim() ?? ""]));

export function blank() {
  return { version: 1, completed: {}, drafts: {}, reviews: {} };
}

function localDay(date, offset = 0) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

export function restore(json) {
  if (json === null) return blank();
  const data = JSON.parse(json);
  if (data?.version !== 1 || !["completed", "drafts", "reviews"].every((key) => isRecord(data[key]))) {
    throw new Error("Formato de progresso incompatível.");
  }
  const validDay = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const result = blank();
  for (const [id, entry] of Object.entries(data.completed)) {
    if (!ids.has(id)) continue;
    if (!isRecord(entry) || !workFields.every((key) => hasText(entry[key])) || !validDay(entry.date)) {
      throw new Error("Registro de sessão inválido.");
    }
    result.completed[id] = { ...fieldValues(entry), date: entry.date };
  }
  for (const [id, entry] of Object.entries(data.drafts)) {
    if (!ids.has(id) || result.completed[id]) continue;
    if (!isRecord(entry) || !workFields.every((key) => entry[key] === undefined || typeof entry[key] === "string")
      || ![0, 1, 2].includes(entry.step) || (entry.step > 0 && !hasText(entry.prediction))) {
      throw new Error("Rascunho inválido.");
    }
    result.drafts[id] = { ...fieldValues(entry), step: entry.step };
  }
  for (const id of Object.keys(result.completed)) {
    const entry = data.reviews[id];
    if (!isRecord(entry) || !(entry.due === null || validDay(entry.due)) || !Array.isArray(entry.history)
      || !entry.history.every((item) => isRecord(item) && validDay(item.date) && hasText(item.response)
        && ["pass", "retry"].includes(item.outcome))) {
      throw new Error("Registro de revisão inválido.");
    }
    result.reviews[id] = {
      due: entry.due,
      history: entry.history.map(({ date, outcome, response }) => ({ date, outcome, response })),
    };
  }
  return result;
}

export function currentSession(state) {
  const latestDraft = Object.keys(state.drafts).at(-1);
  return sessions.find(({ id }) => id === latestDraft) ?? sessions.find(({ id }) => !state.completed[id]);
}

export function updateDraft(state, id, patch) {
  if (!ids.has(id) || state.completed[id]) return state;
  const draft = { ...state.drafts[id], ...patch };
  const drafts = { ...state.drafts };
  delete drafts[id];
  drafts[id] = { ...draft, step: draft.step ?? 0 };
  return { ...state, drafts };
}

export function complete(state, id, work, date = new Date()) {
  if (!ids.has(id)) throw new Error("Sessão desconhecida.");
  if (state.completed[id]) return state;
  if (!workFields.every((key) => hasText(work[key]))) throw new Error("Preencha a previsão, a evidência, a explicação e o próximo passo.");
  const drafts = { ...state.drafts };
  delete drafts[id];
  return {
    ...state,
    drafts,
    completed: { ...state.completed, [id]: { ...fieldValues(work), date: localDay(date) } },
    reviews: { ...state.reviews, [id]: { due: localDay(date, 1), history: [] } },
  };
}

export function dueReviews(state, date = new Date()) {
  const today = localDay(date);
  return sessions.filter(({ id }) => state.reviews[id]?.due && state.reviews[id].due <= today)
    .sort((first, second) => state.reviews[first.id].due.localeCompare(state.reviews[second.id].due));
}

export function rateReview(state, id, outcome, response, date = new Date()) {
  const review = state.reviews[id];
  const today = localDay(date);
  if (!review?.due || review.due > today || !hasText(response) || !["pass", "retry"].includes(outcome)) {
    throw new Error("Registre uma resposta para uma revisão disponível.");
  }
  const alreadyRecalled = review.history.some((item) => item.outcome === "pass");
  const due = outcome === "retry" ? localDay(date, 1) : alreadyRecalled ? null : localDay(date, 7);
  return {
    ...state,
    reviews: {
      ...state.reviews,
      [id]: { due, history: [...review.history, { date: today, outcome, response: response.trim() }] },
    },
  };
}
