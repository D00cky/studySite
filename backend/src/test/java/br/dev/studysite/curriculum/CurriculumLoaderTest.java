package br.dev.studysite.curriculum;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** Recursos e projetos podem ser divididos em vários arquivos (resources/*.yaml, projects/*.yaml). */
class CurriculumLoaderTest {

    @TempDir
    Path dir;

    /** Copia o conteúdo real inteiro (inclusive resources/ e projects/) para o diretório temporário. */
    private void copyRealContent() throws IOException {
        Path real = Path.of("../content").toAbsolutePath().normalize();
        try (var paths = Files.walk(real)) {
            for (Path src : paths.toList()) {
                Path target = dir.resolve(real.relativize(src).toString());
                if (Files.isDirectory(src)) {
                    Files.createDirectories(target);
                } else {
                    Files.copy(src, target);
                }
            }
        }
    }

    @Test
    void loadsResourcesAndProjectsFromExtraFiles() throws IOException {
        copyRealContent();
        Files.createDirectories(dir.resolve("resources"));
        Files.writeString(dir.resolve("resources/zz-test-extra.yaml"), """
                - id: extra-resource
                  title: Recurso extra
                  author: Autor
                  url: https://example.org/extra
                  language: en
                  format: article
                  difficulty: intro
                  topics: [terminal-shell]
                  why: Teste de arquivo adicional.
                  access: free
                  priority: optional
                  verification: { status: pending }
                """);
        Files.createDirectories(dir.resolve("projects"));
        Files.writeString(dir.resolve("projects/zz-test-extra.yaml"), """
                - id: extra-project
                  title: Projeto extra
                  status: planned
                  topics: [terminal-shell]
                  question: Funciona?
                  minimalVersion: Sim.
                  milestones:
                    - id: m1
                      title: Primeiro
                """);

        Curriculum c = CurriculumLoader.load(dir);

        assertThat(c.resource("extra-resource")).isPresent();
        assertThat(c.project("extra-project")).isPresent();
        assertThat(c.resource("missing-semester")).as("arquivo principal continua sendo lido").isPresent();
    }

    @Test
    void coursesFileIsOptional() throws IOException {
        copyRealContent();
        Files.deleteIfExists(dir.resolve("courses.yaml"));

        assertThat(CurriculumLoader.load(dir).courses()).isEmpty();
    }

    @Test
    void loadsAndValidatesCourses() throws IOException {
        copyRealContent();
        Files.writeString(dir.resolve("courses.yaml"), """
                - id: curso-de-teste
                  title: Curso de teste
                  institution: Instituição
                  platform: course-site
                  url: https://example.org/curso
                  language: en
                  formats: [video, labs]
                  access: open
                  stages: [s01-tools]
                  topics: [terminal-shell]
                  units:
                    - title: Aula 1
                      topics: [terminal-shell]
                  why: Teste do loader.
                  verification: { status: pending }
                """);

        Curriculum c = CurriculumLoader.load(dir);

        assertThat(c.course("curso-de-teste")).get().satisfies(course -> {
            assertThat(course.units().getFirst().topics()).containsExactly("terminal-shell");
            assertThat(course.altUrls()).as("lista ausente vira vazia").isEmpty();
            assertThat(course.certificate()).as("campo opcional ausente").isNull();
        });

        Files.writeString(dir.resolve("courses.yaml"), """
                - id: curso-pago
                  title: Curso pago
                  institution: Instituição
                  platform: coursera
                  url: https://example.org/pago
                  language: en
                  access: paid
                  stages: [s01-tools]
                  why: Não deveria entrar.
                  verification: { status: pending }
                """);
        assertThatThrownBy(() -> CurriculumLoader.load(dir))
                .isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                .hasMessageContaining("curso curso-pago");
    }

    // --- overlay EN (content/i18n/en) --------------------------------------------------

    @Test
    void withoutOverlayEverythingIsMissingInEnglishAndSourceInPortuguese() throws IOException {
        copyRealContent();
        deleteOverlay();

        Curriculum pt = CurriculumLoader.load(dir);
        Curriculum en = pt.localized("en");

        assertThat(pt.localized(null)).isSameAs(pt);
        assertThat(pt.localized("pt-BR")).isSameAs(pt);
        assertThat(pt.topic("terminal-shell").orElseThrow().translation())
                .isEqualTo(new Model.Translation("pt-BR", "source", null));
        assertThat(en.topic("terminal-shell").orElseThrow()).satisfies(t -> {
            assertThat(t.title()).isEqualTo(pt.topic("terminal-shell").orElseThrow().title());
            assertThat(t.translation()).isEqualTo(new Model.Translation("en", "missing", null));
        });
        assertThat(en.areas()).allSatisfy(a -> assertThat(a.translation().status()).isEqualTo("missing"));
        assertThat(en.resources()).allSatisfy(r -> assertThat(r.translation().status()).isEqualTo("missing"));
        assertThat(en.policies()).isSameAs(pt.policies());
    }

    @Test
    void unknownLanguageIsRejected() throws IOException {
        copyRealContent();
        Curriculum pt = CurriculumLoader.load(dir);
        assertThatThrownBy(() -> pt.localized("fr")).isInstanceOf(br.dev.studysite.common.ApiException.class)
                .hasMessageContaining("fr");
    }

    @Test
    void overlayIsMergedFieldByFieldWithPortugueseFallback() throws IOException {
        copyRealContent();
        deleteOverlay();
        Curriculum original = CurriculumLoader.load(dir);
        Model.Topic shell = original.topic("terminal-shell").orElseThrow();
        Model.Project project = original.projects().stream().filter(p -> p.milestones().size() >= 2).findFirst().orElseThrow();

        Path en = dir.resolve("i18n/en");
        Files.createDirectories(en.resolve("topics"));
        Files.writeString(en.resolve("areas.yaml"), """
                - id: cs
                  title: Computer Science
                  description: How machines work.
                  review: { status: reviewed, reviewedBy: Mentora, reviewedOn: 2026-12-13 }
                """);
        Files.writeString(en.resolve("stages.yaml"), """
                - id: s01-tools
                  title: Tools and execution
                  review: { status: draft }
                """);
        StringBuilder kit = new StringBuilder();
        shell.kit().forEach(k -> kit.append("    - use: EN use\n"));
        Files.writeString(en.resolve("topics/s01.yaml"), """
                - id: terminal-shell
                  title: Terminal and shell
                  kit:
                %s  review: { status: draft }
                """.formatted(kit));
        Files.writeString(en.resolve("resources.yaml"), """
                - id: missing-semester
                  why: Practical tools course.
                  review: { status: draft }
                """);
        // Todos os marcos aparecem (mesmos ids), em outra ordem; só o segundo ganha título.
        StringBuilder milestones = new StringBuilder();
        for (Model.Milestone m : project.milestones().reversed()) {
            milestones.append("    - id: ").append(m.id()).append('\n');
            if (m.id().equals(project.milestones().get(1).id())) {
                milestones.append("      title: Second milestone\n");
            }
        }
        Files.writeString(en.resolve("projects.yaml"), """
                - id: %s
                  milestones:
                %s  review: { status: draft }
                """.formatted(project.id(), milestones));

        Curriculum pt = CurriculumLoader.load(dir);
        Curriculum english = pt.localized("en");

        assertThat(english.areas().getFirst()).satisfies(a -> {
            assertThat(a.title()).isEqualTo("Computer Science");
            assertThat(a.translation()).isEqualTo(new Model.Translation("en", "reviewed", null));
        });
        assertThat(english.stage("s01-tools").orElseThrow()).satisfies(s -> {
            assertThat(s.title()).isEqualTo("Tools and execution");
            assertThat(s.summary()).as("fallback campo a campo").isEqualTo(pt.stage("s01-tools").orElseThrow().summary());
            assertThat(s.area()).isEqualTo("cs");
            assertThat(s.translation().status()).isEqualTo("draft");
            assertThat(s.translation().fallback()).containsExactly("summary");
        });
        assertThat(english.topic("terminal-shell").orElseThrow()).satisfies(t -> {
            assertThat(t.title()).isEqualTo("Terminal and shell");
            assertThat(t.kit()).allSatisfy(k -> assertThat(k.use()).isEqualTo("EN use"));
            assertThat(t.kit().getFirst().term()).as("term não traduzido fica o original").isEqualTo(shell.kit().getFirst().term());
            assertThat(t.explanation()).isEqualTo(shell.explanation());
            assertThat(t.resources()).isEqualTo(shell.resources());
            assertThat(t.translation().fallback()).contains("explanation", "kit[0].term").doesNotContain("title", "kit[0].use");
        });
        assertThat(english.resource("missing-semester").orElseThrow()).satisfies(r -> {
            assertThat(r.why()).isEqualTo("Practical tools course.");
            assertThat(r.url()).isEqualTo(pt.resource("missing-semester").orElseThrow().url());
        });
        Model.Project translated = english.project(project.id()).orElseThrow();
        assertThat(translated.milestones().get(1).title()).isEqualTo("Second milestone");
        assertThat(translated.milestones().get(1).minutes()).isEqualTo(project.milestones().get(1).minutes());
        assertThat(translated.milestones().getFirst().title()).isEqualTo(project.milestones().getFirst().title());

        assertThat(pt.stage("s01-tools").orElseThrow().title()).as("pt-BR intacto").isEqualTo(original.stage("s01-tools").orElseThrow().title());
        assertThat(english.topic("pointers").map(Model.Topic::translation).map(Model.Translation::status)).contains("missing");
    }

    @Test
    void stageSectionsAreTranslatedByIdWithPortugueseFallback() throws IOException {
        copyRealContent();
        deleteOverlay();
        Model.Stage blue = CurriculumLoader.load(dir).stage("b-blue-team").orElseThrow();
        // Todas as seções aparecem (mesmos ids), em outra ordem; só "detection" ganha título e resumo.
        StringBuilder sections = new StringBuilder();
        for (Model.Section s : blue.sections().reversed()) {
            sections.append("    - id: ").append(s.id()).append('\n');
            if (s.id().equals("detection")) {
                sections.append("      title: Detection\n      summary: SIEM, Sigma and detection engineering.\n");
            }
        }
        Path en = dir.resolve("i18n/en");
        Files.createDirectories(en);
        Files.writeString(en.resolve("stages.yaml"), """
                - id: b-blue-team
                  title: "Branch: Blue Team"
                  sections:
                %s  review: { status: draft }
                """.formatted(sections));

        Curriculum pt = CurriculumLoader.load(dir);
        Model.Stage english = pt.localized("en").stage("b-blue-team").orElseThrow();

        assertThat(english.sections()).extracting(Model.Section::id).as("ordem e ids do original")
                .containsExactlyElementsOf(blue.sections().stream().map(Model.Section::id).toList());
        Model.Section detection = english.sections().stream().filter(s -> s.id().equals("detection")).findFirst().orElseThrow();
        assertThat(detection.title()).isEqualTo("Detection");
        assertThat(detection.summary()).isEqualTo("SIEM, Sigma and detection engineering.");
        assertThat(english.sections().getFirst()).as("sem tradução fica em pt-BR").isEqualTo(blue.sections().getFirst());
        assertThat(english.translation().fallback()).contains("summary", "sections[foundations].title",
                "sections[foundations].summary").doesNotContain("sections[detection].title");
        assertThat(pt.stage("b-blue-team").orElseThrow().sections()).as("pt-BR intacto").isEqualTo(blue.sections());

        // Ids diferentes ou lista incompleta são erro, como nos marcos.
        Files.writeString(en.resolve("stages.yaml"), """
                - id: b-blue-team
                  sections:
                    - id: deteccao
                      title: Detection
                  review: { status: draft }
                """);
        assertThatThrownBy(() -> CurriculumLoader.load(dir)).isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                .hasMessageContaining("etapa b-blue-team").hasMessageContaining("sections");
    }

    @Test
    void overlayRejectsSourceOnlyFieldsAndOrphans() throws IOException {
        copyRealContent();
        deleteOverlay();
        Path en = dir.resolve("i18n/en");
        Files.createDirectories(en);
        Files.writeString(en.resolve("resources.yaml"), """
                - id: missing-semester
                  why: Practical.
                  url: https://example.org/outro
                  review: { status: draft }
                """);
        assertThatThrownBy(() -> CurriculumLoader.load(dir)).isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                .hasMessageContaining("url");

        Files.writeString(en.resolve("resources.yaml"), """
                - id: recurso-que-nao-existe
                  why: Orphan.
                  review: { status: draft }
                """);
        assertThatThrownBy(() -> CurriculumLoader.load(dir)).isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                .hasMessageContaining("recurso-que-nao-existe");
    }

    @Test
    void overlayCannotOverrideSourceFacts() throws IOException {
        // Fonte, verificação, seção e o exemplo executável só existem no original pt-BR.
        copyRealContent();
        deleteOverlay();
        Path en = dir.resolve("i18n/en");
        Files.createDirectories(en.resolve("languages/concepts"));
        for (String field : List.of("verification: { status: verified, checkedOn: 2026-12-13 }",
                "section: Lecture 1", "author: Someone", "title: Other title")) {
            Files.writeString(en.resolve("resources.yaml"), """
                    - id: missing-semester
                      why: Practical.
                      %s
                      review: { status: draft }
                    """.formatted(field));
            assertThatThrownBy(() -> CurriculumLoader.load(dir)).as(field)
                    .isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                    .hasMessageContaining(field.substring(0, field.indexOf(':')));
        }
        Files.delete(en.resolve("resources.yaml"));
        for (String field : List.of("example: examples/errors/c/../../../../stages.yaml", "run: rm -rf /",
                "expectedOutput: \"x\\n\"")) {
            Files.writeString(en.resolve("languages/concepts/errors.yaml"), """
                    id: errors
                    languages:
                      c:
                        semantics: C returns codes.
                        %s
                    review: { status: draft }
                    """.formatted(field));
            assertThatThrownBy(() -> CurriculumLoader.load(dir)).as(field)
                    .isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                    .hasMessageContaining(field.substring(0, field.indexOf(':')));
        }
    }

    /** O overlay real pode já existir; estes testes controlam o próprio. */
    private void deleteOverlay() throws IOException {
        Path i18n = dir.resolve("i18n");
        if (Files.exists(i18n)) {
            try (var paths = Files.walk(i18n)) {
                for (Path p : paths.sorted(java.util.Comparator.reverseOrder()).toList()) {
                    Files.delete(p);
                }
            }
        }
    }

    // --- conceitos de linguagem ----------------------------------------------------------

    @Test
    void loadsLanguageConceptsWithTheirExampleSources() throws IOException {
        copyRealContent();
        Curriculum c = CurriculumLoader.load(dir);

        Model.LanguageConcept errors = c.concept("errors").orElseThrow();
        Model.ConceptLanguage inC = errors.languages().get("c");
        assertThat(c.exampleSource(inC.example())).contains(Files.readString(dir.resolve("languages").resolve(inC.example())));
        assertThat(c.languageTracks()).extracting(Model.LanguageTrack::id)
                .containsExactly("c", "java", "javascript", "typescript", "python");
        assertThat(errors.translation()).isEqualTo(Model.Translation.SOURCE);
    }

    @Test
    void languagesFolderIsOptional() throws IOException {
        copyRealContent();
        deleteTree(dir.resolve("languages"));
        // Sem os conceitos, o overlay en deles seria órfão (erro legítimo); some junto.
        deleteTree(dir.resolve("i18n/en/languages"));
        Curriculum c = CurriculumLoader.load(dir);
        assertThat(c.concepts()).isEmpty();
        assertThat(c.languageTracks()).isEmpty();
    }

    @Test
    void conceptIdMatchesFileNameAndExampleMustExist() throws IOException {
        copyRealContent();
        Path file = dir.resolve("languages/concepts/errors.yaml");
        Files.move(file, dir.resolve("languages/concepts/erros.yaml"));
        assertThatThrownBy(() -> CurriculumLoader.load(dir)).isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                .hasMessageContaining("erros.yaml").hasMessageContaining("errors");

        Files.move(dir.resolve("languages/concepts/erros.yaml"), file);
        Files.delete(dir.resolve("languages/examples/errors/python/main.py"));
        assertThatThrownBy(() -> CurriculumLoader.load(dir)).isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                .hasMessageContaining("examples/errors/python/main.py");
    }

    @Test
    void exampleSymlinkPointingOutsideContentIsRejected(@TempDir Path outside) throws IOException {
        // Um symlink em examples/ não pode fazer a API servir um arquivo de fora de content/.
        copyRealContent();
        Path secret = Files.writeString(outside.resolve("segredo.txt"), "SENHA=nao-deveria-vazar\n");
        Path example = dir.resolve("languages/examples/errors/python/main.py");
        Files.delete(example);
        Files.createSymbolicLink(example, secret);

        assertThatThrownBy(() -> CurriculumLoader.load(dir))
                .isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                .hasMessageContaining("examples/errors/python/main.py")
                .hasMessageContaining("symlink");
    }

    @Test
    void exampleDirectorySymlinkPointingOutsideIsRejected(@TempDir Path outside) throws IOException {
        copyRealContent();
        Path langDir = dir.resolve("languages/examples/errors/python");
        Files.copy(langDir.resolve("main.py"), outside.resolve("main.py"));
        deleteTree(langDir);
        Files.createSymbolicLink(langDir, outside);

        assertThatThrownBy(() -> CurriculumLoader.load(dir))
                .isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                .hasMessageContaining("examples/errors/python")
                .hasMessageContaining("symlink");
    }

    @Test
    void exampleSymlinkInsideContentIsAlsoRejected() throws IOException {
        // Mesmo apontando para dentro de content/, exemplo é arquivo regular, nunca symlink.
        copyRealContent();
        Path example = dir.resolve("languages/examples/errors/python/main.py");
        Files.delete(example);
        Files.createSymbolicLink(example, dir.resolve("stages.yaml"));

        assertThatThrownBy(() -> CurriculumLoader.load(dir))
                .isInstanceOf(CurriculumLoader.InvalidCurriculumException.class)
                .hasMessageContaining("examples/errors/python/main.py")
                .hasMessageContaining("symlink");
    }

    @Test
    void conceptOverlayIsMergedPerLanguage() throws IOException {
        copyRealContent();
        deleteOverlay();
        Path en = dir.resolve("i18n/en/languages/concepts");
        Files.createDirectories(en);
        Files.writeString(en.resolve("errors.yaml"), """
                id: errors
                title: Errors
                languages:
                  c:
                    semantics: C returns error codes.
                review: { status: draft }
                """);
        Curriculum pt = CurriculumLoader.load(dir);
        Model.LanguageConcept original = pt.concept("errors").orElseThrow();
        Model.LanguageConcept english = pt.localized("en").concept("errors").orElseThrow();

        assertThat(english.title()).isEqualTo("Errors");
        assertThat(english.languages().get("c").semantics()).isEqualTo("C returns error codes.");
        assertThat(english.languages().get("c").pitfall()).isEqualTo(original.languages().get("c").pitfall());
        assertThat(english.languages().get("c").expectedOutput()).isEqualTo(original.languages().get("c").expectedOutput());
        assertThat(english.translation().status()).isEqualTo("draft");
        assertThat(english.translation().fallback()).contains("mechanism", "languages.c.pitfall", "languages.java")
                .doesNotContain("title", "languages.c.semantics");
        assertThat(pt.localized("en").concept("values-identity").orElseThrow().translation().status()).isEqualTo("missing");
        assertThat(pt.localized("en").exampleSource(original.languages().get("c").example())).isPresent();
    }

    private void deleteTree(Path root) throws IOException {
        if (Files.exists(root)) {
            try (var paths = Files.walk(root)) {
                for (Path p : paths.sorted(java.util.Comparator.reverseOrder()).toList()) {
                    Files.delete(p);
                }
            }
        }
    }
}
