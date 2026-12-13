package br.dev.studysite;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;

/** Painel pessoal: atividade recente (eventos reais e datados) e pendências do ciclo de estudo. */
class DashboardIntegrationTest extends IntegrationTest {

    @Autowired
    JdbcClient jdbc;

    private UUID idOf(ApiClient client) {
        return UUID.fromString(client.get("/api/auth/me").expect(200).text("id"));
    }

    private String startAttempt(ApiClient client, String topicId) {
        return client.post("/api/me/attempts", """
                {"topicId": "%s"}""".formatted(topicId)).expect(201).text("id");
    }

    private static List<String> types(JsonNode events) {
        List<String> out = new ArrayList<>();
        events.forEach(e -> out.add(e.get("type").asString()));
        return out;
    }

    private static JsonNode topic(JsonNode activity, String topicId) {
        for (JsonNode t : activity.get("topics")) {
            if (t.get("topicId").asString().equals(topicId)) {
                return t;
            }
        }
        return null;
    }

    @Test
    void submittingAnAttemptStampsSubmittedAtOnce() {
        ApiClient lia = register("Lia");
        String attempt = startAttempt(lia, "pointers");
        assertThat(submittedAt(attempt)).as("tentativa em andamento não tem envio").isNull();

        lia.patch("/api/me/attempts/" + attempt, """
                {"status": "submitted"}""").expect(200);
        OffsetDateTime stamped = submittedAt(attempt);
        assertThat(stamped).isNotNull();

        lia.patch("/api/me/attempts/" + attempt, """
                {"notes": "anotação depois do envio"}""").expect(200);
        lia.patch("/api/me/attempts/" + attempt, """
                {"notes": "de novo", "status": "submitted"}""").expect(200);
        assertThat(submittedAt(attempt)).as("salvar notas não muda o envio").isEqualTo(stamped);
    }

    private OffsetDateTime submittedAt(String attemptId) {
        return jdbc.sql("SELECT submitted_at FROM exercise_attempt WHERE id = ?")
                .param(UUID.fromString(attemptId)).query(OffsetDateTime.class).optional().orElse(null);
    }

    @Test
    void activityListsOnlyRealEventsSince() {
        ApiClient lia = register("Lia");
        ApiClient caio = register("Caio");
        UUID liaId = idOf(lia);

        // Registro antigo, fora da janela: não aparece como evento, mas conta no status inicial.
        jdbc.sql("""
                INSERT INTO resource_event (user_id, resource_id, topic_id, kind, created_at)
                VALUES (?, 'cs50-memory', 'stack-heap-lifetime', 'opened', now() - interval '30 days')
                """).param(liaId).update();
        // Tentativa enviada antes da migration: sem submitted_at, nunca vira evento de envio.
        jdbc.sql("""
                INSERT INTO exercise_attempt (user_id, topic_id, exercise_id, status, started_at, updated_at)
                VALUES (?, 'c-strings', 'ex-safe-strings', 'submitted', now() - interval '40 days', now() - interval '40 days')
                """).param(liaId).update();

        lia.post("/api/me/resource-events", """
                {"resourceId": "cs50-memory", "topicId": "pointers", "kind": "opened"}""").expect(201);
        String evidence = lia.post("/api/evidence", """
                {"topicId": "pointers", "kind": "text", "title": "Swap", "body": "desenho"}""").expect(201).text("id");
        lia.post("/api/me/resource-events", """
                {"resourceId": "cs50-memory", "topicId": "stack-heap-lifetime", "kind": "opened"}""").expect(201);

        caio.post("/api/me/resource-events", """
                {"resourceId": "cs50-memory", "topicId": "c-strings", "kind": "opened"}""").expect(201);
        startAttempt(caio, "c-strings");

        JsonNode activity = lia.get("/api/me/activity?days=7&tz=America/Sao_Paulo").expect(200).json();
        assertThat(activity.get("days").asInt()).isEqualTo(7);
        assertThat(activity.hasNonNull("from")).isTrue();

        JsonNode events = activity.get("events");
        assertThat(types(events)).containsExactlyInAnyOrder("resource_opened", "evidence_created", "resource_opened");
        for (JsonNode e : events) {
            assertThat(e.hasNonNull("at")).isTrue();
            assertThat(e.get("topicId").asString()).as("eventos de outra pessoa não aparecem").isNotEqualTo("c-strings");
            if (e.get("type").asString().equals("evidence_created")) {
                assertThat(e.get("refId").asString()).isEqualTo(evidence);
            }
            if (e.get("type").asString().equals("resource_opened")) {
                assertThat(e.get("refId").asString()).isEqualTo("cs50-memory");
            }
        }

        JsonNode pointers = topic(activity, "pointers");
        assertThat(pointers.get("statusAtStart").asString()).isEqualTo("not_started");
        assertThat(pointers.get("statusNow").asString()).isEqualTo("evidence");
        JsonNode memory = topic(activity, "stack-heap-lifetime");
        assertThat(memory.get("statusAtStart").asString()).as("considera registros anteriores à janela")
                .isEqualTo("exploring");
        assertThat(memory.get("statusNow").asString()).isEqualTo("exploring");
        assertThat(topic(activity, "c-strings")).as("tópico sem evento na janela fica de fora").isNull();
    }

    @Test
    void activityIncludesAttemptsSelfAssessmentFeedbackReviewAndFocus() {
        ApiClient mentor = register("Mentora");
        ApiClient lia = register("Lia");
        UUID liaId = idOf(lia);
        JsonNode group = mentor.post("/api/groups", "{\"name\": \"Time\"}").expect(201).json();
        String groupId = group.get("id").asString();
        lia.post("/api/groups/join", "{\"inviteCode\": \"" + group.get("inviteCode").asString() + "\"}").expect(200);

        String attempt = startAttempt(lia, "pointers");
        lia.patch("/api/me/attempts/" + attempt, "{\"status\": \"submitted\"}").expect(200);
        lia.post("/api/me/self-assessments", "{\"topicId\": \"pointers\", \"level\": 2}").expect(201);
        String evidence = lia.post("/api/evidence", """
                {"topicId": "pointers", "attemptId": "%s", "kind": "text", "title": "Swap"}""".formatted(attempt))
                .expect(201).text("id");
        String review = lia.post("/api/evidence/" + evidence + "/review-requests", """
                {"groupId": "%s"}""".formatted(groupId)).expect(201).json().get("request").get("id").asString();
        mentor.post("/api/review-requests/" + review + "/feedback", """
                {"verdict": "changes_requested", "body": "Explique o desenho."}""").expect(201);
        lia.post("/api/review-requests/" + review + "/feedback", """
                {"verdict": "comment", "body": "Explicado."}""").expect(201);
        mentor.post("/api/review-requests/" + review + "/feedback", """
                {"verdict": "accepted", "body": "Ok."}""").expect(201);
        jdbc.sql("""
                INSERT INTO focus_block (user_id, kind, topic_id, planned_minutes, started_at, ended_at)
                VALUES (?, 'focus', 'pointers', 25, now() - interval '1 hour', now() - interval '35 minutes'),
                       (?, 'break', NULL, 5, now() - interval '30 minutes', now() - interval '25 minutes'),
                       (?, 'focus', 'pointers', 25, now() - interval '20 minutes', now() - interval '20 minutes')
                """).params(liaId, liaId, liaId).update();

        JsonNode activity = lia.get("/api/me/activity?tz=UTC").expect(200).json();
        assertThat(activity.get("days").asInt()).as("janela padrão").isEqualTo(7);
        assertThat(types(activity.get("events"))).containsExactlyInAnyOrder("attempt_started", "attempt_submitted",
                "self_assessed", "evidence_created", "feedback_received", "review_accepted", "focus_completed");
        JsonNode pointers = topic(activity, "pointers");
        assertThat(pointers.get("statusAtStart").asString()).isEqualTo("not_started");
        assertThat(pointers.get("statusNow").asString()).isEqualTo("demonstrated");

        // O comentário da própria pessoa não é "feedback recebido"; a mentora não vê a atividade dela.
        JsonNode mentorActivity = mentor.get("/api/me/activity").expect(200).json();
        assertThat(mentorActivity.get("events").size()).isZero();
    }

    @Test
    void openingResourcesNeverGoesBeyondExploring() {
        ApiClient lia = register("Lia");
        lia.post("/api/me/resource-events", """
                {"resourceId": "cs50-memory", "topicId": "pointers", "kind": "opened"}""").expect(201);
        lia.post("/api/me/resource-events", """
                {"resourceId": "cs50-memory", "topicId": "pointers", "kind": "finished"}""").expect(201);
        JsonNode activity = lia.get("/api/me/activity?days=90&tz=UTC").expect(200).json();
        assertThat(types(activity.get("events"))).containsExactlyInAnyOrder("resource_opened", "resource_finished");
        assertThat(topic(activity, "pointers").get("statusNow").asString()).isEqualTo("exploring");
    }

    @Test
    void activityWindowIsCappedAndTimeZoneMustBeAnIanaName() {
        ApiClient lia = register("Lia");
        assertThat(lia.get("/api/me/activity?days=365&tz=UTC").expect(200).json().get("days").asInt()).isEqualTo(90);
        lia.get("/api/me/activity?tz=Lua/Base").expect(400);
        lia.get("/api/me/activity?tz=%2B03:00").expect(400);
        lia.get("/api/me/activity?tz=America/Sao_Paulo").expect(200);
    }

    @Test
    void statusAtStartCountsAcceptanceByFeedbackTimeNotByRequestStatus() {
        ApiClient mentor = register("Mentora");
        ApiClient lia = register("Lia");
        JsonNode group = mentor.post("/api/groups", "{\"name\": \"Time\"}").expect(201).json();
        lia.post("/api/groups/join", "{\"inviteCode\": \"" + group.get("inviteCode").asString() + "\"}").expect(200);

        // Evidência antiga (antes da janela), aceita agora: no início da janela era só "evidence".
        String evidence = lia.post("/api/evidence", """
                {"topicId": "pointers", "kind": "text", "title": "Swap"}""").expect(201).text("id");
        jdbc.sql("UPDATE evidence SET created_at = now() - interval '30 days' WHERE id = ?")
                .param(UUID.fromString(evidence)).update();
        String review = lia.post("/api/evidence/" + evidence + "/review-requests", """
                {"groupId": "%s"}""".formatted(group.get("id").asString())).expect(201)
                .json().get("request").get("id").asString();
        mentor.post("/api/review-requests/" + review + "/feedback", """
                {"verdict": "accepted", "body": "Ok."}""").expect(201);

        JsonNode pointers = topic(lia.get("/api/me/activity?days=7&tz=UTC").expect(200).json(), "pointers");
        assertThat(pointers.get("statusAtStart").asString()).isEqualTo("evidence");
        assertThat(pointers.get("statusNow").asString()).isEqualTo("demonstrated");
    }

    @Test
    void gapsNeverIncludeOtherPeoplesRecords() {
        ApiClient mentor = register("Mentora");
        ApiClient caio = register("Caio");
        ApiClient lia = register("Lia");
        JsonNode group = mentor.post("/api/groups", "{\"name\": \"Time\"}").expect(201).json();
        String invite = "{\"inviteCode\": \"" + group.get("inviteCode").asString() + "\"}";
        caio.post("/api/groups/join", invite).expect(200);
        lia.post("/api/groups/join", invite).expect(200);

        // Caio, colega de grupo de Lia, tem tentativa sem evidência e evidência sem revisão.
        String orphan = startAttempt(caio, "pointers");
        caio.patch("/api/me/attempts/" + orphan, "{\"status\": \"submitted\"}").expect(200);
        caio.post("/api/evidence", """
                {"topicId": "c-strings", "kind": "text", "title": "strlen", "visibility": "group", "groupId": "%s"}"""
                .formatted(group.get("id").asString())).expect(201);

        assertThat(lia.get("/api/me/study-gaps").expect(200).json().size()).as("Lia não tem registros").isZero();
        assertThat(lia.get("/api/me/activity?days=90&tz=UTC").expect(200).json().get("events").size()).isZero();
    }

    private static List<String> gapKeys(JsonNode gaps) {
        List<String> out = new ArrayList<>();
        gaps.forEach(g -> out.add(g.get("kind").asString() + ":" + g.get("topicId").asString()
                + (g.hasNonNull("refId") ? ":" + g.get("refId").asString() : "")));
        return out;
    }

    @Test
    void gapsDeriveFromOwnRecords() {
        ApiClient lia = register("Lia");

        // Tentativa enviada sem evidência; outra enviada com evidência; uma ainda em andamento.
        String orphan = startAttempt(lia, "pointers");
        lia.patch("/api/me/attempts/" + orphan, "{\"status\": \"submitted\"}").expect(200);
        String covered = startAttempt(lia, "c-strings");
        lia.patch("/api/me/attempts/" + covered, "{\"status\": \"submitted\"}").expect(200);
        String evidence = lia.post("/api/evidence", """
                {"topicId": "c-strings", "attemptId": "%s", "kind": "text", "title": "strlen"}""".formatted(covered))
                .expect(201).text("id");
        startAttempt(lia, "stack-heap-lifetime");
        lia.post("/api/me/self-assessments", "{\"topicId\": \"stack-heap-lifetime\", \"level\": 1}").expect(201);
        // Só leitura: "exploring", não pede autoavaliação.
        lia.post("/api/me/resource-events", """
                {"resourceId": "cs50-memory", "topicId": "compilation-pipeline", "kind": "opened"}""")
                .expect(201);

        JsonNode gaps = lia.get("/api/me/study-gaps").expect(200).json();
        assertThat(gapKeys(gaps)).as("sem grupo, evidência sem revisão não é pendência").containsExactlyInAnyOrder(
                "attempt_without_evidence:pointers:" + orphan,
                "no_self_assessment:pointers",
                "no_self_assessment:c-strings");

        // Com grupo, a evidência sem pedido de revisão vira pendência; pedir revisão a resolve.
        ApiClient mentor = register("Mentora");
        JsonNode group = mentor.post("/api/groups", "{\"name\": \"Time\"}").expect(201).json();
        lia.post("/api/groups/join", "{\"inviteCode\": \"" + group.get("inviteCode").asString() + "\"}").expect(200);
        assertThat(gapKeys(lia.get("/api/me/study-gaps").expect(200).json()))
                .contains("evidence_without_review:c-strings:" + evidence);
        lia.post("/api/evidence/" + evidence + "/review-requests", """
                {"groupId": "%s"}""".formatted(group.get("id").asString())).expect(201);
        lia.post("/api/me/self-assessments", "{\"topicId\": \"c-strings\", \"level\": 2}").expect(201);
        assertThat(gapKeys(lia.get("/api/me/study-gaps").expect(200).json())).containsExactlyInAnyOrder(
                "attempt_without_evidence:pointers:" + orphan,
                "no_self_assessment:pointers");
    }
}
