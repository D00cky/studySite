package br.dev.studysite.curriculum;

import static org.assertj.core.api.Assertions.assertThat;

import br.dev.studysite.curriculum.Model.Stage;
import br.dev.studysite.curriculum.Model.Topic;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

/** Valida o conteúdo real em content/ — roda sem banco. */
class CurriculumContentTest {

    static Curriculum curriculum;

    @BeforeAll
    static void load() {
        curriculum = CurriculumLoader.load(Path.of("../content").toAbsolutePath().normalize());
    }

    @Test
    void hasSixteenCoreStagesAndSixBranches() {
        assertThat(curriculum.stages().stream().filter(s -> s.kind().equals("core"))).hasSize(16);
        assertThat(curriculum.stages().stream().filter(s -> s.kind().equals("branch"))).hasSize(6);
    }

    @Test
    void blueTeamBranchIsAFullDefensiveCurriculum() {
        List<Topic> topics = curriculum.topics().stream().filter(t -> t.stage().equals("b-blue-team")).toList();
        java.util.Set<String> ids = topics.stream().map(Topic::id).collect(java.util.stream.Collectors.toSet());
        assertThat(topics).as("tópicos do ramo blue").hasSizeBetween(15, 23);
        // Uma âncora por seção: fundamentos, telemetria, detecção, rede, endpoint/forense, malware,
        // hardening/gestão, threat intel e fechamento.
        assertThat(ids).contains("defensive-home-lab", "windows-event-sysmon", "sigma-detection-rules",
                "network-security-monitoring", "memory-forensics", "malware-triage-yara",
                "vulnerability-management", "threat-intel-sharing", "incident-reporting-playbooks");
        // Cada tópico começa por um recurso que alguém de fato abriu.
        assertThat(topics).allSatisfy(t -> assertThat(curriculum.resource(t.resources().start()).orElseThrow()
                .verification().status()).as("recurso inicial de %s", t.id()).isEqualTo("verified"));
        assertThat(curriculum.projects()).as("projetos de lab do ramo blue")
                .filteredOn(p -> p.topics().stream().anyMatch(ids::contains))
                .hasSizeGreaterThanOrEqualTo(4);
    }

    @Test
    void blueTeamBranchIsAuthoredAndIndependent() {
        Stage blue = curriculum.stage("b-blue-team").orElseThrow();
        assertThat(blue.kind()).isEqualTo("branch");
        assertThat(blue.area()).isEqualTo("cyber");
        assertThat(blue.team()).isEqualTo("blue");
        assertThat(blue.status()).isEqualTo("authored");
        assertThat(blue.dependsOn()).contains("s14-security", "s09-networking", "s07-operating-systems");

        List<Topic> topics = curriculum.topics().stream().filter(t -> t.stage().equals("b-blue-team")).toList();
        assertThat(topics).hasSizeGreaterThanOrEqualTo(3)
                .allSatisfy(t -> assertThat(t.status()).as(t.id()).isEqualTo("authored"));
        java.util.Set<String> topicIds = topics.stream().map(Topic::id).collect(java.util.stream.Collectors.toSet());

        // Um projeto do ramo, começando pela prática deliberada.
        assertThat(curriculum.projects())
                .filteredOn(p -> p.topics().stream().anyMatch(topicIds::contains))
                .isNotEmpty()
                .allSatisfy(p -> assertThat(p.milestones().getFirst().id()).as(p.id()).isEqualTo("m0-redigitar"));

        // Nenhuma etapa alcançável por dependsOn é do time red (o validador também barra; aqui fica explícito).
        java.util.Deque<String> todo = new java.util.ArrayDeque<>(blue.dependsOn());
        java.util.Set<String> seen = new java.util.HashSet<>();
        while (!todo.isEmpty()) {
            String id = todo.pop();
            if (seen.add(id)) {
                Stage s = curriculum.stage(id).orElseThrow();
                assertThat(s.team()).as("dependência %s do ramo blue", id).isNotEqualTo("red");
                todo.addAll(s.dependsOn());
            }
        }
    }

    @Test
    void redAndBlueTeamBranchesAreSplitIntoNamedSections() {
        assertThat(sectionIds("b-red-team")).containsExactly("foundations-lab", "recon", "web", "network-systems",
                "binary-exploitation", "wrap-up");
        assertThat(sectionIds("b-blue-team")).containsExactly("foundations", "logs-telemetry", "detection", "network",
                "endpoint-forensics", "malware", "hardening-management", "threat-intel", "wrap-up");
        for (String stage : List.of("b-red-team", "b-blue-team")) {
            assertThat(curriculum.stage(stage).orElseThrow().sections())
                    .allSatisfy(s -> assertThat(s.title()).as(s.id()).isNotBlank());
            assertThat(curriculum.topics()).filteredOn(t -> t.stage().equals(stage))
                    .allSatisfy(t -> assertThat(sectionIds(stage)).as("seção de %s", t.id()).contains(t.section()));
        }
        // Âncoras: o tópico certo em cada ponta de seção.
        assertThat(curriculum.topic("broken-access-control-idor").orElseThrow().section()).isEqualTo("web");
        assertThat(curriculum.topic("red-team-scope-authorization").orElseThrow().section()).isEqualTo("foundations-lab");
        assertThat(curriculum.topic("memory-forensics").orElseThrow().section()).isEqualTo("endpoint-forensics");
        // Nenhuma outra etapa ganhou seções inventadas.
        assertThat(curriculum.stages()).filteredOn(s -> !s.sections().isEmpty()).extracting(Stage::id)
                .containsExactlyInAnyOrder("b-red-team", "b-blue-team");
    }

    private static List<String> sectionIds(String stage) {
        return curriculum.stage(stage).orElseThrow().sections().stream().map(Model.Section::id).toList();
    }

    @Test
    void redTeamBranchIsAuthoredAndIndependent() {
        Stage red = curriculum.stage("b-red-team").orElseThrow();
        assertThat(red.kind()).isEqualTo("branch");
        assertThat(red.area()).isEqualTo("cyber");
        assertThat(red.team()).isEqualTo("red");
        assertThat(red.status()).isEqualTo("authored");
        assertThat(red.dependsOn()).contains("s14-security", "s09-networking", "s07-operating-systems");

        List<Topic> topics = curriculum.topics().stream().filter(t -> t.stage().equals("b-red-team")).toList();
        assertThat(topics).hasSizeGreaterThanOrEqualTo(3)
                .allSatisfy(t -> assertThat(t.status()).as(t.id()).isEqualTo("authored"));
        java.util.Set<String> topicIds = topics.stream().map(Topic::id).collect(java.util.stream.Collectors.toSet());

        // Os dois projetos do ramo começam pela prática deliberada (m0-redigitar).
        assertThat(curriculum.projects())
                .filteredOn(p -> p.topics().stream().anyMatch(topicIds::contains))
                .hasSizeGreaterThanOrEqualTo(2)
                .allSatisfy(p -> assertThat(p.milestones().getFirst().id()).as(p.id()).isEqualTo("m0-redigitar"));

        // Nenhuma etapa alcançável por dependsOn é do time blue (o validador também barra; aqui fica explícito).
        java.util.Deque<String> todo = new java.util.ArrayDeque<>(red.dependsOn());
        java.util.Set<String> seen = new java.util.HashSet<>();
        while (!todo.isEmpty()) {
            String id = todo.pop();
            if (seen.add(id)) {
                Stage s = curriculum.stage(id).orElseThrow();
                assertThat(s.team()).as("dependência %s do ramo red", id).isNotEqualTo("blue");
                todo.addAll(s.dependsOn());
            }
        }
    }

    @Test
    void firstFourStagesAreFullyAuthored() {
        List<String> authoredStages = List.of("s01-tools", "s02-data-machine", "s03-c-compilation", "s04-memory-runtime");
        for (String stageId : authoredStages) {
            assertThat(curriculum.stage(stageId)).get().extracting(Stage::status).isEqualTo("authored");
            List<Topic> topics = curriculum.topics().stream().filter(t -> t.stage().equals(stageId)).toList();
            assertThat(topics).isNotEmpty().allSatisfy(t -> assertThat(t.status()).isEqualTo("authored"));
        }
    }

    @Test
    void wholeCurriculumIsAuthored() {
        assertThat(curriculum.stages()).allSatisfy(s -> assertThat(s.status()).as(s.id()).isEqualTo("authored"));
        assertThat(curriculum.topics()).allSatisfy(t -> assertThat(t.status()).as(t.id()).isEqualTo("authored"));
        assertThat(curriculum.projects()).allSatisfy(p -> assertThat(p.status()).as(p.id()).isEqualTo("authored"));
    }

    @Test
    void everyTopicHasTheTwoDrillDownLayers() {
        assertThat(curriculum.topics()).allSatisfy(t -> {
            assertThat(t.kit()).as("kit mínimo de %s", t.id()).hasSizeBetween(3, 7);
            assertThat(t.deepDive()).as("aprofundamento de %s", t.id()).hasSizeGreaterThanOrEqualTo(2);
        });
    }

    @Test
    void everyProjectStartsWithDeliberatePractice() {
        assertThat(curriculum.projects()).allSatisfy(p -> {
            assertThat(p.practice()).as("prática de %s", p.id()).isNotNull();
            assertThat(p.practice().references()).as("referências de %s", p.id()).isNotEmpty();
            assertThat(p.milestones().getFirst().id()).as("primeiro marco de %s", p.id()).isEqualTo("m0-redigitar");
        });
        assertThat(curriculum.policies().practiceMethod()).isNotNull();
    }

    // Linguagens registradas em frontend/src/components/Markdown.tsx (sem auto-detecção).
    static final java.util.Set<String> HIGHLIGHTED = java.util.Set.of(
            "bash", "c", "diff", "go", "http", "java", "javascript", "json", "makefile", "python", "shell", "sql",
            "typescript", "yaml");
    static final java.util.regex.Pattern FENCE =
            java.util.regex.Pattern.compile("(?m)^```([a-z]*)\\n(.*?)^```", java.util.regex.Pattern.DOTALL);
    static final java.util.regex.Pattern BOLD = java.util.regex.Pattern.compile("\\*\\*[^*]+\\*\\*");

    @Test
    void everyExplanationIsOneFocusedLessonWithAWorkedExample() {
        // A explicação é a aula: cabe numa leitura (nem rasa nem paredão), destaca poucos termos e
        // mostra o mecanismo num exemplo concreto em bloco de código, curto e com destaque de sintaxe.
        List<String> problems = new java.util.ArrayList<>();
        for (Topic t : curriculum.topics()) {
            String text = t.explanation();
            java.util.regex.Matcher fence = FENCE.matcher(text);
            int blocks = 0;
            while (fence.find()) {
                blocks++;
                if (!fence.group(1).isEmpty() && !HIGHLIGHTED.contains(fence.group(1))) {
                    problems.add(t.id() + ": linguagem sem destaque '" + fence.group(1) + "'");
                }
                long lines = fence.group(2).lines().count();
                if (lines > 15) problems.add(t.id() + ": bloco de código com " + lines + " linhas (máx. 15)");
            }
            if (blocks == 0) problems.add(t.id() + ": sem exemplo em bloco de código");
            int prose = FENCE.matcher(text).replaceAll("").strip().length();
            if (prose < 900 || prose > 1800) problems.add(t.id() + ": texto com " + prose + " caracteres (900 a 1800)");
            long bold = BOLD.matcher(text).results().count();
            if (bold > 6) problems.add(t.id() + ": " + bold + " trechos em negrito (máx. 6)");
        }
        assertThat(problems).as("explicações fora do padrão").isEmpty();
    }

    @Test
    void kitTermsArePlainTextBecauseTheyRenderAsCodeAndAreCopied() {
        // O termo do kit já aparece como código e vai inteiro para o botão Copiar: crase de markdown
        // apareceria crua na tela e iria junto para a área de transferência.
        assertThat(curriculum.topics()).allSatisfy(t -> assertThat(t.kit())
                .allSatisfy(k -> assertThat(k.term()).as("kit de %s", t.id()).doesNotContain("`")));
    }

    @Test
    void everyTopicHasAtLeastOneVideo() {
        assertThat(curriculum.topics()).allSatisfy(t ->
                assertThat(t.resources().videos()).as("vídeos de %s", t.id()).isNotEmpty());
    }

    @Test
    void requiredDependenciesExist() {
        // Arquitetura sustenta SO e bancos; redes, SO e bancos sustentam distribuídos.
        assertThat(curriculum.stage("s07-operating-systems").orElseThrow().dependsOn()).contains("s02-data-machine");
        assertThat(curriculum.stage("s13-distributed-systems").orElseThrow().dependsOn())
                .contains("s09-networking", "s11-database-internals");
        assertThat(curriculum.stage("s11-database-internals").orElseThrow().dependsOn()).contains("s07-operating-systems");
    }

    @Test
    void pendingResourcesNeverCarryAVerificationDate() {
        assertThat(curriculum.resources()).allSatisfy(r -> {
            if (r.verification().status().equals("pending")) {
                assertThat(r.verification().checkedOn()).isNull();
            }
        });
    }

    @Test
    void verifiedCoursesAreFreeToFollowAndLinkAStage() {
        var verified = curriculum.courses().stream()
                .filter(c -> c.verification().status().equals("verified")).toList();
        assertThat(verified).as("ao menos um curso verificado no catálogo").isNotEmpty();
        assertThat(verified).allSatisfy(c -> {
            assertThat(c.access()).as("acesso de %s", c.id()).isNotIn("paid", "restricted");
            assertThat(c.stages()).as("etapas de %s", c.id()).isNotEmpty();
        });
        assertThat(curriculum.courses()).allSatisfy(c -> {
            if (c.verification().status().equals("pending")) {
                assertThat(c.verification().checkedOn()).as("data de %s", c.id()).isNull();
            }
        });
    }

    @Test
    void everyCoreStageHasAtLeastOneVerifiedCourse() {
        // Regra 8 do levantamento: cada etapa core tem ao menos um curso completo, gratuito e verificado.
        var coveredStages = curriculum.courses().stream()
                .filter(c -> c.verification().status().equals("verified"))
                .flatMap(c -> c.stages().stream())
                .collect(java.util.stream.Collectors.toSet());
        var uncovered = curriculum.stages().stream()
                .filter(s -> s.kind().equals("core"))
                .map(Stage::id)
                .filter(id -> !coveredStages.contains(id))
                .toList();
        assertThat(uncovered).as("etapas core sem curso verified").isEmpty();
    }

    @Test
    void errorDetectionLessonExistsAndIsLinked() {
        Topic t = curriculum.topic("error-detection").orElseThrow();
        assertThat(t.status()).isEqualTo("authored");
        assertThat(t.prerequisites()).contains("binary-hexadecimal");
        assertThat(t.resources().videos()).contains("ben-eater-how-do-crcs-work");
        assertThat(curriculum.topic("tcp-udp-sockets").orElseThrow().related()).contains("error-detection");
        assertThat(curriculum.resource("computerphile-crc").orElseThrow().topics()).contains("error-detection");
    }

    @Test
    void cTaskCliProjectIsFullyAuthored() {
        assertThat(curriculum.project("c-task-cli")).get().satisfies(p -> {
            assertThat(p.status()).isEqualTo("authored");
            assertThat(p.milestones()).hasSizeGreaterThanOrEqualTo(3);
            assertThat(p.reviewQuestions()).isNotEmpty();
        });
    }

    @Test
    void stagesAreGroupedIntoTheThreeAreas() {
        assertThat(curriculum.areas()).extracting(Model.Area::id).containsExactly("cs", "se", "cyber");
        java.util.Map<String, List<String>> byArea = new java.util.HashMap<>();
        curriculum.stages().forEach(s -> byArea.computeIfAbsent(s.area(), k -> new java.util.ArrayList<>()).add(s.id()));
        assertThat(byArea.get("cs")).containsExactlyInAnyOrder("s01-tools", "s02-data-machine", "s03-c-compilation",
                "s04-memory-runtime", "s05-algorithms-basics", "s06-trees-hashing-graphs", "s07-operating-systems",
                "s08-concurrency", "s09-networking", "s10-data-modeling-sql", "s11-database-internals",
                "s13-distributed-systems", "b-interpreters", "b-systems");
        assertThat(byArea.get("se")).containsExactlyInAnyOrder("s12-software-engineering",
                "s15-observability-performance", "s16-infra-applied-ai", "b-frontend", "b-backend-java");
        assertThat(byArea.get("cyber")).contains("s14-security");
        assertThat(curriculum.stage("s14-security").orElseThrow().kind()).as("s14 continua core").isEqualTo("core");
    }

    @Test
    void englishDraftCoversTopicsOfFirstStages() {
        Curriculum en = curriculum.localized("en");
        // Lote C6: cada tópico destas etapas tem overlay EN completo (nenhum campo caindo no pt-BR).
        java.util.function.Predicate<Model.Translation> translated = t -> t != null && "en".equals(t.lang())
                && !"missing".equals(t.status()) && t.fallback() == null;
        for (String stage : List.of("s02-data-machine", "s03-c-compilation", "s04-memory-runtime",
                "s05-algorithms-basics")) {
            assertThat(en.topics().stream().filter(t -> t.stage().equals(stage)))
                    .as("tópicos de %s", stage)
                    .isNotEmpty()
                    .allSatisfy(t -> assertThat(t.translation()).as("tópico %s", t.id()).matches(translated));
        }
    }

    @Test
    void englishPilotCoversAreasStagesAndFirstStage() throws java.io.IOException {
        Curriculum en = curriculum.localized("en");
        // Piloto completo: overlay presente (draft ou reviewed) e nenhum campo caindo no pt-BR.
        java.util.function.Predicate<Model.Translation> translated = t -> t != null && "en".equals(t.lang())
                && !"missing".equals(t.status()) && t.fallback() == null;

        assertThat(en.areas()).allSatisfy(a -> assertThat(a.translation()).as("área %s", a.id()).matches(translated));
        assertThat(en.stages().stream().filter(s -> s.kind().equals("core")))
                .hasSize(16)
                .allSatisfy(s -> assertThat(s.translation()).as("etapa %s", s.id()).matches(translated));
        for (String branch : List.of("b-frontend", "b-backend-java", "b-interpreters", "b-systems")) {
            assertThat(en.stage(branch).orElseThrow().translation()).as("ramo %s", branch).matches(translated);
        }
        assertThat(en.topics().stream().filter(t -> t.stage().equals("s01-tools")))
                .isNotEmpty()
                .allSatisfy(t -> assertThat(t.translation()).as("tópico %s", t.id()).matches(translated));
        assertThat(en.languageTracks()).allSatisfy(t -> assertThat(t.translation()).as("trilha %s", t.id()).matches(translated));
        assertThat(en.concepts()).allSatisfy(c -> assertThat(c.translation()).as("conceito %s", c.id()).matches(translated));

        // Nada é reviewed sem revisor: cada review do overlay em disco é draft sem data ou reviewed com autor e data.
        Path overlay = Path.of("../content/i18n/en").toAbsolutePath().normalize();
        var yaml = tools.jackson.dataformat.yaml.YAMLMapper.builder().build();
        List<Path> files;
        try (var walk = java.nio.file.Files.walk(overlay)) {
            files = walk.filter(f -> f.toString().endsWith(".yaml")).toList();
        }
        assertThat(files).isNotEmpty();
        for (Path file : files) {
            tools.jackson.databind.JsonNode root = yaml.readTree(file.toFile());
            List<tools.jackson.databind.JsonNode> items = new java.util.ArrayList<>();
            if (root.isArray()) {
                root.forEach(items::add);
            } else {
                items.add(root);
            }
            for (var item : items) {
                var review = item.get("review");
                String where = file.getFileName() + "#" + item.path("id").asString();
                assertThat(review).as("review de %s", where).isNotNull();
                if ("reviewed".equals(review.path("status").asString())) {
                    assertThat(review.path("reviewedBy").asString()).as("revisor de %s", where).isNotBlank();
                    assertThat(review.path("reviewedOn").asString()).as("data de %s", where).isNotBlank();
                } else {
                    assertThat(review.path("status").asString()).as("status de %s", where).isEqualTo("draft");
                    assertThat(review.has("reviewedBy") || review.has("reviewedOn")).as("draft sem revisor em %s", where).isFalse();
                }
            }
        }
    }
}
