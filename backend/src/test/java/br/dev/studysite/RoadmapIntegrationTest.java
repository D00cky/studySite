package br.dev.studysite;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** Roadmap: áreas (cs, se, cyber) e a área/time de cada etapa, a partir do conteúdo real. */
class RoadmapIntegrationTest extends IntegrationTest {

    @Test
    void roadmapListsAreasAndTheAreaOfEachStage() {
        JsonNode roadmap = register("Areas").get("/api/curriculum").expect(200).json();

        assertThat(roadmap.get("areas").findValuesAsString("id")).containsExactly("cs", "se", "cyber");
        JsonNode cyber = roadmap.get("areas").get(2);
        assertThat(cyber.get("title").asString()).isNotBlank();
        assertThat(cyber.get("description").asString()).isNotBlank();

        JsonNode security = find(roadmap.get("stages"), "s14-security");
        assertThat(security.get("area").asString()).isEqualTo("cyber");
        assertThat(security.has("team")).as("team ausente não vira null no JSON").isFalse();
        assertThat(find(roadmap.get("stages"), "s01-tools").get("area").asString()).isEqualTo("cs");
        roadmap.get("stages").forEach(s -> assertThat(s.get("area").asString()).as(s.get("id").asString()).isNotBlank());
    }

    @Test
    void topicPageCarriesTheStageArea() {
        JsonNode page = register("AreaTopico").get("/api/curriculum/topics/terminal-shell").expect(200).json();
        assertThat(page.get("stage").get("area").asString()).isEqualTo("cs");
    }

    static JsonNode find(JsonNode array, String id) {
        for (JsonNode n : array) {
            if (id.equals(n.get("id").asString())) {
                return n;
            }
        }
        return null;
    }
}
