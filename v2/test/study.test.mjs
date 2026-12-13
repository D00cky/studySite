import test from "node:test";
import assert from "node:assert/strict";
import { modules, sessions } from "../curriculum.mjs";
import { blank, currentSession, complete, dueReviews, rateReview, restore, updateDraft } from "../study.mjs";

const first = sessions[0].id;
const attempt = { prediction: "Minha hipótese", observation: "cc e saída do programa", explanation: "O executável chamou main", next: "Rodar com argumentos" };
const date = new Date(2026, 11, 13, 18, 0);

test("cada sessão tem pergunta, prática, confirmação, revisão e uma leitura pontual", () => {
  assert.equal(new Set(sessions.map(({ id }) => id)).size, sessions.length);
  for (const module of modules) {
    assert.ok(module.checkpoint && module.sessions.length === 2);
  }
  for (const session of sessions) {
    for (const key of ["prediction", "practice", "criterion", "recall", "answer"]) assert.ok(session[key], session.id);
    assert.equal(session.hints.length, 3);
    assert.equal(new URL(session.source.url).protocol, "https:");
    assert.ok(session.source.section && session.source.purpose);
  }
});

test("retoma o rascunho e avança somente depois de registrar evidência", () => {
  const state = updateDraft(blank(), first, { ...attempt, step: 2 });
  assert.equal(currentSession(state).id, first);
  assert.equal(restore(JSON.stringify(state)).drafts[first].step, 2);
  assert.throws(() => complete(state, first, { ...attempt, observation: " " }, date));
  const done = complete(state, first, attempt, date);
  assert.equal(done.completed[first].observation, attempt.observation);
  assert.equal(done.drafts[first], undefined);
  assert.equal(currentSession(done).id, sessions[1].id);
  assert.deepEqual(complete(done, first, attempt, date), done);
});

test("permite estudar fora da ordem e volta à primeira sessão sem evidência", () => {
  const state = complete(blank(), sessions[1].id, attempt, date);
  assert.equal(currentSession(state).id, first);
});

test("agenda recuperação em dias locais, espaça acertos e retenta dificuldades", () => {
  const state = complete(blank(), first, attempt, date);
  assert.deepEqual(dueReviews(state, date), []);
  const tomorrow = new Date(2026, 11, 14, 8, 0);
  assert.deepEqual(dueReviews(state, tomorrow).map(({ id }) => id), [first]);
  const firstPass = rateReview(state, first, "pass", "Lembrei", tomorrow);
  assert.equal(firstPass.reviews[first].due, "2026-12-21");
  const retry = rateReview(state, first, "retry", "Precisei de pista", tomorrow);
  assert.equal(retry.reviews[first].due, "2026-12-15");
  assert.throws(() => rateReview(state, first, "pass", "Cedo", date));
  assert.throws(() => rateReview(state, first, "pass", " ", tomorrow));
  const finalPass = rateReview(firstPass, first, "pass", "Lembrei", new Date(2026, 11, 21));
  assert.equal(finalPass.reviews[first].due, null);
  assert.equal(finalPass.reviews[first].history.length, 2);
});

test("dados corrompidos não viram progresso e esquema desconhecido é recusado", () => {
  assert.throws(() => restore("invalido"));
  assert.throws(() => restore(JSON.stringify({ ...blank(), version: 2 })));
  const state = blank();
  state.completed[first] = { ...attempt };
  assert.throws(() => restore(JSON.stringify(state)));
});

test("retomada prefere o rascunho usado mais recentemente", () => {
  const later = sessions[2].id;
  let state = updateDraft(blank(), first, { prediction: "Primeira" });
  state = updateDraft(state, later, { prediction: "Outra" });
  assert.equal(currentSession(state).id, later);
  state = updateDraft(state, first, { prediction: "Voltei à primeira" });
  assert.equal(currentSession(restore(JSON.stringify(state))).id, first);
});
