package br.dev.studysite.curriculum;

import br.dev.studysite.common.ApiException;
import br.dev.studysite.curriculum.Model.Course;
import br.dev.studysite.curriculum.Model.Policies;
import br.dev.studysite.curriculum.Model.Project;
import br.dev.studysite.curriculum.Model.Resource;
import br.dev.studysite.curriculum.Model.Stage;
import br.dev.studysite.curriculum.Model.Topic;
import java.text.Normalizer;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Conteúdo curado (somente leitura). Dados pessoais ficam em /api/me/*. */
@RestController
@RequestMapping("/api/curriculum")
class CurriculumController {

    /** Resumo usado no mapa e na lista acessível do roadmap. section é o id da seção da etapa (ou ausente). */
    record TopicSummary(String id, String stage, String section, String title, String status, String objective,
            List<String> prerequisites, List<String> related, Model.Translation translation) {
        static TopicSummary of(Topic t) {
            return new TopicSummary(t.id(), t.stage(), t.section(), t.title(), t.status(), t.objective(),
                    t.prerequisites(), t.related(), t.translation());
        }
    }

    record Roadmap(List<Model.Area> areas, Collection<Stage> stages, List<TopicSummary> topics) {
    }

    record TopicPage(Topic topic, Stage stage, Resource startResource, List<Resource> deeperResources, List<Resource> videos,
            List<Resource> deepDiveResources, List<Resource> books, List<Resource> moreVideos,
            List<Resource> moreResources,
            List<TopicSummary> prerequisites, List<TopicSummary> unlocks, List<TopicSummary> related,
            List<ProjectSummary> projects) {
    }

    record ProjectSummary(String id, String title, String status, boolean cumulative, String track, String question,
            List<String> topics, int milestoneCount, int minutes, Model.Translation translation) {
        static ProjectSummary of(Project p) {
            int minutes = p.milestones().stream().mapToInt(m -> m.minutes() == null ? 0 : m.minutes()).sum();
            return new ProjectSummary(p.id(), p.title(), p.status(), p.cumulative(), p.track(), p.question(), p.topics(),
                    p.milestones().size(), minutes, p.translation());
        }
    }

    private final Curriculum original;

    CurriculumController(Curriculum curriculum) {
        this.original = curriculum;
    }

    /** Currículo no idioma de ?lang= (pt-BR ou en; ausente = pt-BR; outro valor = 400). */
    private Curriculum in(String lang) {
        return original.localized(lang);
    }

    @GetMapping
    Roadmap roadmap(@RequestParam(required = false) String lang) {
        Curriculum curriculum = in(lang);
        return new Roadmap(curriculum.areas(), curriculum.stages(), curriculum.topics().stream().map(TopicSummary::of).toList());
    }

    @GetMapping("/topics")
    List<TopicSummary> topics(@RequestParam(required = false) String q, @RequestParam(required = false) String stage,
            @RequestParam(required = false) String status, @RequestParam(required = false) String lang) {
        return in(lang).topics().stream()
                .filter(t -> stage == null || stage.equals(t.stage()))
                .filter(t -> status == null || status.equals(t.status()))
                .filter(t -> matches(q, t.id(), t.title(), t.objective()))
                .map(TopicSummary::of).toList();
    }

    @GetMapping("/topics/{id}")
    TopicPage topic(@PathVariable String id, @RequestParam(required = false) String lang) {
        Curriculum curriculum = in(lang);
        Topic t = curriculum.topic(id).orElseThrow(() -> ApiException.notFound("Tópico não encontrado.", "Topic not found."));
        Resource start = t.resources() == null || t.resources().start() == null ? null
                : curriculum.resource(t.resources().start()).orElseThrow();
        List<Resource> videos = t.resources() == null ? List.of()
                : t.resources().videos().stream().map(r -> curriculum.resource(r).orElseThrow()).toList();
        List<Resource> deepDive = t.deepDive().stream().map(Model.DeepDivePoint::resource).filter(java.util.Objects::nonNull)
                .distinct().map(r -> curriculum.resource(r).orElseThrow()).toList();
        // Livros de referência: qualquer recurso de formato book ligado ao tópico na biblioteca
        // (essenciais primeiro), mesmo que a lição não o cite diretamente.
        List<Resource> candidates = curriculum.resources().stream()
                .filter(r -> "book".equals(r.format()) && r.topics().contains(id))
                .toList();
        // Quando um capítulo do livro está ligado ao tópico, o livro inteiro (mesma URL, sem seção) sai da lista.
        java.util.Set<String> chapterUrls = candidates.stream().filter(r -> r.section() != null)
                .map(Resource::url).collect(java.util.stream.Collectors.toSet());
        // O item fica onde é lido primeiro: start e deepDive vêm antes da referência, então
        // um capítulo já citado ali não se repete em books (e o livro inteiro continua de fora).
        java.util.Set<String> readBeforeBooks = new java.util.HashSet<>();
        if (start != null) readBeforeBooks.add(start.id());
        deepDive.forEach(r -> readBeforeBooks.add(r.id()));
        List<Resource> books = candidates.stream()
                .filter(r -> r.section() != null || !chapterUrls.contains(r.url()))
                .filter(r -> !readBeforeBooks.contains(r.id()))
                .sorted(java.util.Comparator.comparing((Resource r) -> !"core".equals(r.priority())))
                .toList();
        // A leitura complementar da lição não repete o que já aparece em outra lista da página
        // (capítulos de livro em books, recursos citados no aprofundamento etc.).
        java.util.Set<String> shownElsewhere = new java.util.HashSet<>();
        if (start != null) shownElsewhere.add(start.id());
        java.util.stream.Stream.of(videos, deepDive, books).flatMap(List::stream).forEach(r -> shownElsewhere.add(r.id()));
        List<Resource> deeper = t.resources() == null ? List.of()
                : t.resources().deeper().stream().filter(r -> !shownElsewhere.contains(r))
                        .map(r -> curriculum.resource(r).orElseThrow()).toList();
        // "Mais para aprofundar": o resto da biblioteca ligado ao tópico que a lição não cita.
        java.util.Set<String> inLesson = new java.util.HashSet<>(shownElsewhere);
        deeper.forEach(r -> inLesson.add(r.id()));
        java.util.Comparator<Resource> order = java.util.Comparator
                .comparing((Resource r) -> !"core".equals(r.priority()))
                .thenComparing(r -> !"pt-BR".equals(r.language()))
                .thenComparing(Resource::title);
        List<Resource> more = curriculum.resources().stream()
                .filter(r -> r.topics().contains(id) && !inLesson.contains(r.id()) && !"book".equals(r.format()))
                .sorted(order).toList();
        List<Resource> moreVideos = more.stream().filter(r -> "video".equals(r.format())).toList();
        List<Resource> moreResources = more.stream().filter(r -> !"video".equals(r.format())).toList();
        return new TopicPage(t, curriculum.stage(t.stage()).orElseThrow(), start, deeper, videos, deepDive, books,
                moreVideos, moreResources,
                summaries(curriculum, t.prerequisites()),
                curriculum.topics().stream().filter(o -> o.prerequisites().contains(id)).map(TopicSummary::of).toList(),
                summaries(curriculum, t.related()),
                curriculum.projects().stream()
                        .filter(p -> p.topics().contains(id) || id.equals(t.experiment() == null ? null : t.experiment().project()))
                        .map(ProjectSummary::of).toList());
    }

    @GetMapping("/resources")
    List<Resource> resources(@RequestParam(required = false) String q, @RequestParam(required = false) String topic,
            @RequestParam(required = false) String language, @RequestParam(required = false) String format,
            @RequestParam(required = false) String difficulty, @RequestParam(required = false) String priority,
            @RequestParam(required = false) String lang) {
        return in(lang).resources().stream()
                .filter(r -> topic == null || r.topics().contains(topic))
                .filter(r -> language == null || language.equals(r.language()))
                .filter(r -> format == null || format.equals(r.format()))
                .filter(r -> difficulty == null || difficulty.equals(r.difficulty()))
                .filter(r -> priority == null || priority.equals(r.priority()))
                .filter(r -> matches(q, r.title(), r.author(), r.why(), r.section()))
                .toList();
    }

    @GetMapping("/resources/{id}")
    Resource resource(@PathVariable String id, @RequestParam(required = false) String lang) {
        return in(lang).resource(id).orElseThrow(() -> ApiException.notFound("Recurso não encontrado.", "Resource not found."));
    }

    /** Cursos completos; filtros opcionais combinam com E. IDs desconhecidos dão 400. */
    @GetMapping("/courses")
    List<Course> courses(@RequestParam(required = false) String stage, @RequestParam(required = false) String topic,
            @RequestParam(required = false) String lang) {
        Curriculum curriculum = in(lang);
        curriculum.checkStage(stage);
        curriculum.checkTopic(topic);
        return curriculum.courses().stream()
                .filter(c -> stage == null || c.stages().contains(stage))
                .filter(c -> topic == null || c.topics().contains(topic))
                .toList();
    }

    @GetMapping("/projects")
    List<ProjectSummary> projects(@RequestParam(required = false) String lang) {
        return in(lang).projects().stream().map(ProjectSummary::of).toList();
    }

    @GetMapping("/projects/{id}")
    Project project(@PathVariable String id, @RequestParam(required = false) String lang) {
        return in(lang).project(id).orElseThrow(() -> ApiException.notFound("Projeto não encontrado.", "Project not found."));
    }

    @GetMapping("/policies")
    Policies policies(@RequestParam(required = false) String lang) {
        // Políticas ainda não têm overlay: en devolve o texto pt-BR (lang só é validado).
        return in(lang).policies();
    }

    // --- linguagens (content/languages) ---------------------------------------------------

    /**
     * Resumo do conceito para listas: sem o texto por linguagem nem o código. notApplicable mapeia
     * cada linguagem que não se aplica ao motivo, na ordem fixa e no idioma da variante usada.
     */
    record ConceptSummary(String id, String title, List<String> topics, List<String> availableIn,
            Map<String, String> notApplicable, Model.Translation translation) {
        static ConceptSummary of(Model.LanguageConcept c) {
            List<String> available = new java.util.ArrayList<>();
            Map<String, String> notApplicable = new LinkedHashMap<>();
            for (String l : CurriculumValidator.CONCEPT_LANGUAGES) {
                Model.ConceptLanguage x = c.languages().get(l);
                if (x == null) {
                    continue;
                }
                if (x.notApplicable() == null) {
                    available.add(l);
                } else {
                    notApplicable.put(l, x.notApplicable());
                }
            }
            return new ConceptSummary(c.id(), c.title(), c.topics(), List.copyOf(available),
                    java.util.Collections.unmodifiableMap(notApplicable), c.translation());
        }
    }

    record LanguagesIndex(List<Model.LanguageTrack> tracks, List<ConceptSummary> concepts) {
    }

    /** Uma coluna da comparação; source é o conteúdo do arquivo example. Não aplicável: só notApplicable. */
    record ConceptLanguageView(String lang, String semantics, String pitfall, String example, String fileName,
            String source, String run, String expectedOutput, String notApplicable) {
    }

    record ConceptPage(String id, String title, String mechanism, List<TopicSummary> topics,
            List<String> compareQuestions, List<ConceptLanguageView> languages, Model.Translation translation) {
    }

    @GetMapping("/languages")
    LanguagesIndex languages(@RequestParam(required = false) String lang) {
        Curriculum curriculum = in(lang);
        return new LanguagesIndex(curriculum.languageTracks(),
                curriculum.concepts().stream().map(ConceptSummary::of).toList());
    }

    /** Comparação lado a lado, sempre na ordem c, java, javascript, typescript, python. */
    @GetMapping("/languages/{id}")
    ConceptPage concept(@PathVariable String id, @RequestParam(required = false) String lang) {
        Curriculum curriculum = in(lang);
        Model.LanguageConcept c = curriculum.concept(id)
                .orElseThrow(() -> ApiException.notFound("Conceito não encontrado.", "Concept not found."));
        List<ConceptLanguageView> columns = CurriculumValidator.CONCEPT_LANGUAGES.stream().map(l -> {
            Model.ConceptLanguage x = c.languages().get(l);
            String fileName = x.example() == null ? null : java.nio.file.Path.of(x.example()).getFileName().toString();
            return new ConceptLanguageView(l, x.semantics(), x.pitfall(), x.example(), fileName,
                    curriculum.exampleSource(x.example()).orElse(null), x.run(), x.expectedOutput(), x.notApplicable());
        }).toList();
        return new ConceptPage(c.id(), c.title(), c.mechanism(), summaries(curriculum, c.topics()),
                c.compareQuestions(), columns, c.translation());
    }

    private static List<TopicSummary> summaries(Curriculum curriculum, List<String> ids) {
        return ids.stream().map(i -> TopicSummary.of(curriculum.topic(i).orElseThrow())).toList();
    }

    /** Busca simples sem acento e sem diferenciar maiúsculas. */
    static boolean matches(String q, String... fields) {
        if (q == null || q.isBlank()) {
            return true;
        }
        String needle = fold(q);
        for (String f : fields) {
            if (f != null && fold(f).contains(needle)) {
                return true;
            }
        }
        return false;
    }

    private static String fold(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).trim();
    }
}
