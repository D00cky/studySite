package br.dev.studysite;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** Catálogo de cursos completos: conteúdo curado, somente leitura, em /api/curriculum/courses. */
class CourseIntegrationTest extends IntegrationTest {

    @Test
    void coursesRequireLogin() {
        anonymous().get("/api/curriculum/courses").expect(401);
    }

    @Test
    void listsCoursesWithTheirFullShape() {
        JsonNode courses = register("Catalogo").get("/api/curriculum/courses").expect(200).json();

        JsonNode sql = find(courses, "cs50-sql");
        assertThat(sql).as("curso verificado do conteúdo real").isNotNull();
        assertThat(sql.get("title").asString()).isEqualTo("CS50's Introduction to Databases with SQL");
        assertThat(sql.get("access").asString()).isEqualTo("open");
        assertThat(sql.get("stages").valueStream().map(JsonNode::asString))
                .contains("s10-data-modeling-sql", "s11-database-internals");
        assertThat(sql.get("units").get(0).get("topics").get(0).asString()).isEqualTo("transactions-basics");
        assertThat(sql.get("verification").get("status").asString()).isEqualTo("verified");
        assertThat(sql.get("verification").get("checkedOn").asString()).isEqualTo("2026-12-13");
        assertThat(sql.has("certificate")).as("campo ausente no YAML não vira null no JSON").isFalse();

        JsonNode cloud = find(courses, "uiuc-cloud-computing-1");
        assertThat(cloud.get("verification").get("status").asString()).isEqualTo("pending");
        assertThat(cloud.get("verification").has("checkedOn")).isFalse();
        assertThat(cloud.get("altUrls").isArray()).as("lista vazia continua presente").isTrue();
    }

    @Test
    void filtersByStageAndTopic() {
        ApiClient someone = register("Filtro");

        JsonNode byStage = someone.get("/api/curriculum/courses?stage=s13-distributed-systems").expect(200).json();
        assertThat(byStage.findValuesAsString("id")).contains("uiuc-cloud-computing-1").doesNotContain("cs50-sql");
        byStage.forEach(c -> assertThat(c.get("stages").valueStream().map(JsonNode::asString))
                .contains("s13-distributed-systems"));

        JsonNode byTopic = someone.get("/api/curriculum/courses?topic=indexes").expect(200).json();
        assertThat(byTopic.findValuesAsString("id")).contains("cs50-sql").doesNotContain("uiuc-cloud-computing-1");

        // "E" verificado pela definição, sem depender de o conteúdo ter ou não a combinação:
        // cada item tem a etapa e o tópico, e o resultado é exatamente a interseção dos filtros individuais.
        String stage = "s10-data-modeling-sql";
        String topic = "consistency-models";
        java.util.Set<String> stageIds = ids(someone.get("/api/curriculum/courses?stage=" + stage).expect(200).json());
        java.util.Set<String> topicIds = ids(someone.get("/api/curriculum/courses?topic=" + topic).expect(200).json());
        JsonNode both = someone.get("/api/curriculum/courses?stage=" + stage + "&topic=" + topic).expect(200).json();

        java.util.Set<String> union = new java.util.HashSet<>(stageIds);
        union.addAll(topicIds);
        java.util.Set<String> intersection = new java.util.HashSet<>(stageIds);
        intersection.retainAll(topicIds);
        assertThat(union).as("o par escolhido precisa distinguir E de OU (algum curso tem só um dos dois)")
                .hasSizeGreaterThan(intersection.size());

        both.forEach(c -> {
            assertThat(c.get("stages").valueStream().map(JsonNode::asString)).as(c.get("id").asString()).contains(stage);
            assertThat(c.get("topics").valueStream().map(JsonNode::asString)).as(c.get("id").asString()).contains(topic);
        });
        assertThat(ids(both)).as("filtros combinam com E").isSubsetOf(stageIds).isSubsetOf(topicIds)
                .containsExactlyInAnyOrderElementsOf(intersection);
    }

    private static java.util.Set<String> ids(JsonNode list) {
        java.util.Set<String> ids = new java.util.HashSet<>();
        list.forEach(n -> ids.add(n.get("id").asString()));
        return ids;
    }

    @Test
    void unknownFilterIdsAreRejected() {
        ApiClient someone = register("Desconhecido");
        someone.get("/api/curriculum/courses?stage=etapa-inexistente").expect(400);
        someone.get("/api/curriculum/courses?topic=topico-inexistente").expect(400);
    }

    private static JsonNode find(JsonNode list, String id) {
        for (JsonNode n : list) {
            if (id.equals(n.get("id").asString())) {
                return n;
            }
        }
        return null;
    }
}
