package br.dev.studysite;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/**
 * ?lang= nos endpoints de currículo: pt-BR (padrão) é a fonte; en aplica content/i18n/en com
 * fallback para pt-BR. Toda entidade traz translation {lang, status}. Não depende de o overlay
 * real já existir: sem tradução, o status é missing. (Fora do padrão Curriculum*, que roda sem Docker.)
 */
class ContentI18nIntegrationTest extends IntegrationTest {

    static final List<String> EN_STATUS = List.of("reviewed", "draft", "missing");

    @Test
    void portugueseIsTheDefaultAndIsMarkedAsSource() {
        ApiClient someone = register("Fonte");
        JsonNode roadmap = someone.get("/api/curriculum").expect(200).json();
        assertSource(roadmap.get("areas").get(0));
        assertSource(roadmap.get("stages").get(0));
        assertSource(roadmap.get("topics").get(0));
        assertThat(someone.get("/api/curriculum?lang=pt-BR").expect(200).json()).isEqualTo(roadmap);
    }

    @Test
    void everyCurriculumEndpointAcceptsEnglish() {
        ApiClient someone = register("English");
        JsonNode roadmap = someone.get("/api/curriculum?lang=en").expect(200).json();
        assertEnglish(roadmap.get("areas").get(0));
        assertEnglish(roadmap.get("stages").get(0));
        assertEnglish(roadmap.get("topics").get(0));
        assertThat(roadmap.get("stages").get(0).get("area").asString()).as("ids e campos não textuais intactos").isEqualTo("cs");

        JsonNode page = someone.get("/api/curriculum/topics/terminal-shell?lang=en").expect(200).json();
        assertEnglish(page.get("topic"));
        assertEnglish(page.get("stage"));
        assertEnglish(page.get("startResource"));
        page.get("projects").forEach(this::assertEnglish);

        someone.get("/api/curriculum/topics?lang=en").expect(200).json().forEach(this::assertEnglish);
        someone.get("/api/curriculum/resources?topic=terminal-shell&lang=en").expect(200).json().forEach(this::assertEnglish);
        assertEnglish(someone.get("/api/curriculum/resources/missing-semester?lang=en").expect(200).json());
        someone.get("/api/curriculum/projects?lang=en").expect(200).json().forEach(this::assertEnglish);
        assertEnglish(someone.get("/api/curriculum/projects/c-task-cli?lang=en").expect(200).json());
        someone.get("/api/curriculum/courses?lang=en").expect(200).json().forEach(this::assertEnglish);
        someone.get("/api/curriculum/policies?lang=en").expect(200);
    }

    @Test
    void unsupportedLanguageIsABadRequest() {
        ApiClient someone = register("Idioma");
        for (String path : List.of("/api/curriculum", "/api/curriculum/topics", "/api/curriculum/topics/terminal-shell",
                "/api/curriculum/resources", "/api/curriculum/resources/missing-semester", "/api/curriculum/projects",
                "/api/curriculum/projects/c-task-cli", "/api/curriculum/courses", "/api/curriculum/policies")) {
            someone.get(path + "?lang=fr").expect(400);
        }
        someone.get("/api/curriculum?lang=EN").expect(400);
    }

    // --- textos de conteúdo nos endpoints pessoais (/api/me/*) -----------------------------

    /** Tópico de s01 que tem overlay en: a primeira sugestão de quem ainda não começou. */
    private static final String S01_TOPIC = "terminal-shell";

    private JsonNode topicIn(ApiClient client, String topicId, String lang) {
        return client.get("/api/curriculum/topics/" + topicId + "?lang=" + lang).expect(200).json().get("topic");
    }

    @Test
    void personalEndpointsFollowTheUsersLocaleWhenLangIsAbsent() {
        ApiClient eve = register("Locale", "en");
        JsonNode en = topicIn(eve, S01_TOPIC, "en");
        JsonNode pt = topicIn(eve, S01_TOPIC, "pt-BR");
        assertThat(en.get("title").asString()).as("o overlay de s01 traduz o título").isNotEqualTo(pt.get("title").asString());

        JsonNode cont = eve.get("/api/me/continue").expect(200).json();
        JsonNode next = cont.get("nextAction");
        assertThat(next.get("kind").asString()).isEqualTo("start_topic");
        assertThat(next.get("topicId").asString()).isEqualTo(S01_TOPIC);
        assertThat(next.get("text").asString()).isEqualTo(en.get("firstAction").asString());
        assertThat(cont.get("suggestedTopic").get("title").asString()).isEqualTo(en.get("title").asString());
        assertThat(cont.get("suggestedTopic").get("reason").asString())
                .isEqualTo("Prerequisites have enough foundation and it has not been started yet.");

        // Pré-requisitos que faltam, na área de trabalho do tópico.
        JsonNode missing = eve.get("/api/me/topics/filesystem-permissions").expect(200).json()
                .get("missingPrerequisites").get(0);
        assertThat(missing.get("topicId").asString()).isEqualTo(S01_TOPIC);
        assertThat(missing.get("title").asString()).isEqualTo(en.get("title").asString());
        assertThat(missing.get("firstAction").asString()).isEqualTo(en.get("firstAction").asString());

        // ?lang= explícito vence o locale salvo.
        assertThat(eve.get("/api/me/continue?lang=pt-BR").expect(200).json().get("nextAction").get("text").asString())
                .isEqualTo(pt.get("firstAction").asString());
        assertThat(eve.get("/api/me/topics/filesystem-permissions?lang=pt-BR").expect(200).json()
                .get("missingPrerequisites").get(0).get("title").asString()).isEqualTo(pt.get("title").asString());
    }

    @Test
    void portugueseUserKeepsPortugueseUnlessAskingForEnglish() {
        ApiClient rui = register("Portugues");
        JsonNode en = topicIn(rui, S01_TOPIC, "en");
        JsonNode pt = topicIn(rui, S01_TOPIC, "pt-BR");
        assertThat(rui.get("/api/me/continue").expect(200).json().get("nextAction").get("text").asString())
                .isEqualTo(pt.get("firstAction").asString());
        JsonNode cont = rui.get("/api/me/continue?lang=en").expect(200).json();
        assertThat(cont.get("nextAction").get("text").asString()).isEqualTo(en.get("firstAction").asString());
        assertThat(cont.get("suggestedTopic").get("title").asString()).isEqualTo(en.get("title").asString());
    }

    @Test
    void personalEndpointsRejectUnsupportedLanguages() {
        ApiClient someone = register("IdiomaMe");
        someone.get("/api/me/continue?lang=fr").expect(400);
        someone.get("/api/me/continue?lang=EN").expect(400);
        someone.get("/api/me/topics/" + S01_TOPIC + "?lang=fr").expect(400);
    }

    @Test
    void attemptActionIsLocalizedButTheUsersOwnNoteIsNeverTranslated() {
        ApiClient eve = register("Nota", "en");
        String enTitle = topicIn(eve, S01_TOPIC, "en").get("title").asString();
        eve.post("/api/me/attempts", """
                {"topicId": "%s", "prediction": "PATH tem vários diretórios"}""".formatted(S01_TOPIC)).expect(201);
        JsonNode next = eve.get("/api/me/continue").expect(200).json().get("nextAction");
        assertThat(next.get("kind").asString()).isEqualTo("continue_attempt");
        assertThat(next.get("text").asString()).isEqualTo("Continue the exercise for " + enTitle);

        String sessionId = eve.post("/api/me/study-sessions", """
                {"mode": "survival", "topicId": "%s"}""".formatted(S01_TOPIC)).expect(201).text("id");
        eve.patch("/api/me/study-sessions/" + sessionId, """
                {"nextAction": "Rodar echo $PATH de novo", "end": true}""").expect(200);
        next = eve.get("/api/me/continue").expect(200).json().get("nextAction");
        assertThat(next.get("kind").asString()).isEqualTo("restart_note");
        assertThat(next.get("text").asString()).as("texto da pessoa, nunca traduzido").isEqualTo("Rodar echo $PATH de novo");
    }

    private void assertSource(JsonNode entity) {
        assertThat(entity.get("translation").get("lang").asString()).isEqualTo("pt-BR");
        assertThat(entity.get("translation").get("status").asString()).isEqualTo("source");
    }

    private void assertEnglish(JsonNode entity) {
        JsonNode t = entity.get("translation");
        assertThat(t).as("translation em %s", entity.path("id").asString()).isNotNull();
        assertThat(t.get("lang").asString()).isEqualTo("en");
        assertThat(t.get("status").asString()).isIn(EN_STATUS);
    }
}
