package br.dev.studysite;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** Trilhas por linguagem e conceitos comparados (content/languages), somente leitura. */
class LanguageConceptIntegrationTest extends IntegrationTest {

    @Test
    void languagesRequireLogin() {
        anonymous().get("/api/curriculum/languages").expect(401);
        anonymous().get("/api/curriculum/languages/errors").expect(401);
    }

    @Test
    void listsTracksAndConceptSummaries() {
        JsonNode index = register("Trilhas").get("/api/curriculum/languages").expect(200).json();

        assertThat(index.get("tracks").findValuesAsString("id"))
                .containsExactly("c", "java", "javascript", "typescript", "python");
        JsonNode c = index.get("tracks").get(0);
        assertThat(c.get("toolchain").asString()).isNotBlank();
        assertThat(c.get("concepts").size()).isPositive();
        assertThat(c.get("translation").get("status").asString()).isEqualTo("source");

        JsonNode errors = RoadmapIntegrationTest.find(index.get("concepts"), "errors");
        assertThat(errors.get("title").asString()).isNotBlank();
        assertThat(errors.get("topics").size()).isPositive();
        assertThat(errors.get("availableIn").valueStream().map(JsonNode::asString)).contains("c", "python");
        assertThat(errors.has("languages")).as("o resumo não carrega o código").isFalse();
        assertThat(errors.get("notApplicable").isObject()).as("motivo por linguagem não aplicável (pode ser vazio)").isTrue();
        errors.get("notApplicable").propertyNames().forEach(l ->
                assertThat(errors.get("availableIn").valueStream().map(JsonNode::asString)).doesNotContain(l));
        assertThat(errors.get("translation").get("lang").asString()).isEqualTo("pt-BR");
    }

    @Test
    void conceptPageEmbedsTheExampleSourceInTheFixedLanguageOrder() throws Exception {
        JsonNode page = register("Conceito").get("/api/curriculum/languages/errors").expect(200).json();

        assertThat(page.get("mechanism").asString()).isNotBlank();
        assertThat(page.get("compareQuestions").size()).isBetween(2, 4);
        assertThat(page.get("topics").get(0).get("title").asString()).as("tópicos resolvidos em resumo").isNotBlank();
        assertThat(page.get("languages").findValuesAsString("lang"))
                .containsExactly("c", "java", "javascript", "typescript", "python");

        JsonNode c = page.get("languages").get(0);
        String example = c.get("example").asString();
        assertThat(c.get("source").asString())
                .isEqualTo(Files.readString(Path.of("../content/languages").resolve(example)));
        assertThat(c.get("fileName").asString()).isEqualTo(Path.of(example).getFileName().toString());
        assertThat(c.get("run").asString()).isNotBlank();
        assertThat(c.get("expectedOutput").asString()).endsWith("\n");
        assertThat(page.get("translation").get("status").asString()).isEqualTo("source");
    }

    @Test
    void unknownConceptIs404AndLanguageIsValidated() {
        ApiClient someone = register("Linguagem");
        someone.get("/api/curriculum/languages/nao-existe").expect(404);
        someone.get("/api/curriculum/languages?lang=fr").expect(400);
        someone.get("/api/curriculum/languages/errors?lang=fr").expect(400);

        JsonNode en = someone.get("/api/curriculum/languages/errors?lang=en").expect(200).json();
        assertThat(en.get("translation").get("lang").asString()).isEqualTo("en");
        assertThat(en.get("translation").get("status").asString()).isIn("reviewed", "draft", "missing");
        assertThat(en.get("languages").get(0).get("source").asString()).as("código não se traduz").isNotBlank();
        someone.get("/api/curriculum/languages?lang=en").expect(200).json().get("tracks")
                .forEach(t -> assertThat(t.get("translation").get("lang").asString()).isEqualTo("en"));
    }
}
