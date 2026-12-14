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

    @Test
    void roadmapCarriesNamedSectionsOfRedAndBlueTeamAndTheSectionOfEachTopic() {
        ApiClient client = register("Secoes");
        JsonNode roadmap = client.get("/api/curriculum").expect(200).json();

        JsonNode red = find(roadmap.get("stages"), "b-red-team");
        assertThat(red.get("sections").findValuesAsString("id")).containsExactly("foundations-lab", "recon", "web",
                "network-systems", "binary-exploitation", "wrap-up");
        assertThat(red.get("sections").get(1).get("title").asString()).isEqualTo("Recon e enumeração");
        assertThat(red.get("sections").get(1).get("summary").asString()).isNotBlank();
        assertThat(find(roadmap.get("stages"), "b-blue-team").get("sections")).hasSize(9);
        assertThat(find(roadmap.get("stages"), "s01-tools").get("sections")).as("etapa sem seções: lista vazia")
                .isEmpty();

        assertThat(find(roadmap.get("topics"), "sql-injection").get("section").asString()).isEqualTo("web");
        assertThat(find(roadmap.get("topics"), "terminal-shell").has("section")).as("sem seção não vira null").isFalse();

        JsonNode page = client.get("/api/curriculum/topics/memory-forensics").expect(200).json();
        assertThat(page.get("topic").get("section").asString()).isEqualTo("endpoint-forensics");
        assertThat(page.get("stage").get("sections").findValuesAsString("id")).contains("endpoint-forensics");

        // Em inglês, sem overlay das seções, o texto cai no pt-BR e os ids não mudam.
        JsonNode english = client.get("/api/curriculum?lang=en").expect(200).json();
        assertThat(find(english.get("stages"), "b-red-team").get("sections").get(1).get("id").asString())
                .isEqualTo("recon");
        assertThat(find(english.get("topics"), "sql-injection").get("section").asString()).isEqualTo("web");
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
