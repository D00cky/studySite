package br.dev.studysite.curriculum;

import br.dev.studysite.curriculum.Model.Area;
import br.dev.studysite.curriculum.Model.Course;
import br.dev.studysite.curriculum.Model.Milestone;
import br.dev.studysite.curriculum.Model.Policies;
import br.dev.studysite.curriculum.Model.Project;
import br.dev.studysite.curriculum.Model.Resource;
import br.dev.studysite.curriculum.Model.Stage;
import br.dev.studysite.curriculum.Model.Topic;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;

/** Regras estruturais do conteúdo. Devolve todos os erros de uma vez. */
final class CurriculumValidator {

    private static final Pattern ID = Pattern.compile("[a-z0-9]+(-[a-z0-9]+)*");
    private static final Set<String> STATUS = Set.of("authored", "planned");
    private static final Set<String> TRACKS = Set.of("lab", "build");
    private static final Set<String> STAGE_KINDS = Set.of("core", "branch");
    private static final Set<String> TEAMS = Set.of("red", "blue");
    /** As cinco linguagens comparadas em content/languages; cada conceito tem exatamente estas chaves. */
    static final List<String> CONCEPT_LANGUAGES = List.of("c", "java", "javascript", "typescript", "python");
    /** Única área com times; Red e Blue são ramos separados dela. */
    private static final String TEAM_AREA = "cyber";
    private static final Set<String> LANGUAGES = Set.of("pt-BR", "en");
    private static final Set<String> FORMATS = Set.of("book", "article", "course", "documentation", "video", "tool", "lab");
    private static final Set<String> DIFFICULTY = Set.of("intro", "intermediate", "advanced");
    private static final Set<String> ACCESS = Set.of("free", "paid", "mixed");
    private static final Set<String> PRIORITY = Set.of("core", "optional");
    /** Acessos que entram no catálogo; paid e restricted são rejeitados (exclusões ficam no relatório). */
    private static final Set<String> COURSE_ACCESS = Set.of("open", "free-enrollment", "audit");
    private static final Set<String> EXCLUDED_COURSE_ACCESS = Set.of("paid", "restricted");
    private static final Set<String> CERTIFICATE = Set.of("none", "free", "paid");

    private final List<String> errors = new ArrayList<>();

    private CurriculumValidator() {
    }

    static List<String> validate(List<Area> areas, List<Stage> stages, List<Topic> topics, List<Resource> resources,
            List<Project> projects, Policies policies, List<Course> courses) {
        CurriculumValidator v = new CurriculumValidator();
        Set<String> areaIds = v.ids("área", areas, Area::id);
        for (Area a : areas) {
            v.required("área " + a.id(), "title", a.title());
            v.required("área " + a.id(), "description", a.description());
            v.noTranslation("área " + a.id(), a.translation());
        }
        Set<String> stageIds = v.ids("etapa", stages, Stage::id);
        Set<String> topicIds = v.ids("tópico", topics, Topic::id);
        Set<String> resourceIds = v.ids("recurso", resources, Resource::id);
        Set<String> projectIds = v.ids("projeto", projects, Project::id);
        v.ids("curso", courses, Course::id);

        for (Stage s : stages) {
            String where = "etapa " + s.id();
            v.required(where, "title", s.title());
            v.required(where, "summary", s.summary());
            v.oneOf(where, "kind", s.kind(), STAGE_KINDS);
            v.oneOf(where, "status", s.status(), STATUS);
            v.refs(where, "dependsOn", s.dependsOn(), stageIds);
            v.noTranslation(where, s.translation());
            if (s.area() == null || s.area().isBlank()) {
                v.error(where + ": falta area");
            } else if (!areaIds.contains(s.area())) {
                v.error(where + ": area inexistente '" + s.area() + "'");
            }
            Set<String> sectionIds = v.ids(where + ": seção", s.sections(), Model.Section::id);
            for (Model.Section section : s.sections()) {
                if (sectionIds.contains(section.id())) {
                    v.required(where + ", seção " + section.id(), "title", section.title());
                }
            }
            if (s.team() != null) {
                v.oneOf(where, "team", s.team(), TEAMS);
                if (!"branch".equals(s.kind()) || !TEAM_AREA.equals(s.area())) {
                    v.error(where + ": team só existe em ramos (kind branch) da área " + TEAM_AREA);
                }
            }
        }
        v.acyclic("etapas", stages, Stage::id, Stage::dependsOn);
        v.teamsStaySeparate(stages, topics);

        Map<String, Resource> resourcesById = new HashMap<>();
        resources.forEach(r -> resourcesById.putIfAbsent(r.id(), r));
        for (Topic t : topics) {
            v.topic(t, stageIds, topicIds, resourcesById, projectIds);
        }
        v.acyclic("pré-requisitos de tópicos", topics, Topic::id, Topic::prerequisites);
        for (Stage s : stages) {
            v.sections(s, topics.stream().filter(t -> s.id().equals(t.stage())).toList());
        }
        for (Stage s : stages) {
            if (topics.stream().noneMatch(t -> s.id().equals(t.stage()))) {
                v.error("etapa " + s.id() + " não tem nenhum tópico");
            }
        }

        for (Resource r : resources) {
            v.resource(r, topicIds);
        }
        for (Project p : projects) {
            v.project(p, topicIds);
        }
        Map<String, String> stageOfTopic = new HashMap<>();
        topics.forEach(t -> stageOfTopic.putIfAbsent(t.id(), t.stage()));
        for (Course c : courses) {
            v.course(c, stageIds, stageOfTopic, resourceIds, projectIds);
        }
        v.policies(policies);
        return v.errors;
    }

    /**
     * Regras do overlay de tradução de um idioma contra o original pt-BR já validado: ids órfãos ou
     * repetidos, revisão (reviewed com autor e data; draft sem data), mesmas contagens nas listas,
     * mesmos ids de marcos, nada traduzido que o original não tenha e reviewed sempre completo.
     */
    static List<String> validateOverlay(String lang, Curriculum pt, Overlay.Content en) {
        CurriculumValidator v = new CurriculumValidator();
        v.overlay(lang, "área", en.areas(), Overlay.AreaText::id, id -> pt.areas().stream()
                .filter(a -> a.id().equals(id)).findFirst().orElse(null));
        v.overlay(lang, "etapa", en.stages(), Overlay.StageText::id, id -> pt.stage(id).orElse(null));
        v.overlay(lang, "tópico", en.topics(), Overlay.TopicText::id, id -> pt.topic(id).orElse(null));
        v.overlay(lang, "recurso", en.resources(), Overlay.ResourceText::id, id -> pt.resource(id).orElse(null));
        v.overlay(lang, "projeto", en.projects(), Overlay.ProjectText::id, id -> pt.project(id).orElse(null));
        v.overlay(lang, "curso", en.courses(), Overlay.CourseText::id, id -> pt.course(id).orElse(null));
        v.overlay(lang, "trilha", en.tracks(), Overlay.TrackText::id, id -> pt.languageTracks().stream()
                .filter(t -> t.id().equals(id)).findFirst().orElse(null));
        v.overlay(lang, "conceito", en.concepts(), Overlay.ConceptText::id, id -> pt.concept(id).orElse(null));
        return v.errors;
    }

    private <T> void overlay(String lang, String kind, List<T> items, Function<T, String> id,
            Function<String, Object> original) {
        Set<String> seen = new HashSet<>();
        for (T item : items) {
            String where = kind + " " + id.apply(item) + " (" + lang + ")";
            Object source = id.apply(item) == null ? null : original.apply(id.apply(item));
            if (source == null) {
                error(where + ": id órfão, não existe no original pt-BR");
                continue;
            }
            if (!seen.add(id.apply(item))) {
                error(where + ": tradução duplicada");
            }
            review(where, Overlay.reviewOf(item));
            Overlay.Diff diff = Overlay.compare(source, item);
            diff.sizeMismatches().forEach(m -> error(where + ": " + m));
            diff.idMismatches().forEach(m -> error(where + ": " + m));
            diff.noOriginal().forEach(f -> error(where + ": " + f + " não existe no original"));
            Overlay.Review r = Overlay.reviewOf(item);
            if (r != null && "reviewed".equals(r.status()) && !diff.fallback().isEmpty()) {
                error(where + ": reviewed exige tradução completa; faltam " + diff.fallback());
            }
        }
    }

    private void review(String where, Overlay.Review r) {
        if (r == null) {
            error(where + ": falta review (status draft ou reviewed)");
            return;
        }
        if ("reviewed".equals(r.status())) {
            required(where, "review.reviewedBy", r.reviewedBy());
            try {
                LocalDate.parse(String.valueOf(r.reviewedOn()));
            } catch (DateTimeParseException e) {
                error(where + ": review reviewed exige reviewedOn no formato AAAA-MM-DD");
            }
        } else if ("draft".equals(r.status())) {
            if (r.reviewedOn() != null) {
                error(where + ": review draft não pode ter reviewedOn (data só quando alguém revisou)");
            }
        } else {
            error(where + ": review.status deve ser 'draft' ou 'reviewed' ('" + r.status() + "')");
        }
    }

    /**
     * Estrutura de content/languages (ver content/languages/FORMAT.md). Quem executa os exemplos e
     * compara o stdout é o gate em tools/examples/; aqui só campos, IDs e caminhos.
     *
     * @param examples caminhos de arquivo existentes, relativos a content/languages/ (ex.: examples/errors/c/main.c)
     */
    static List<String> validateLanguages(List<Model.LanguageTrack> tracks, List<Model.LanguageConcept> concepts,
            Set<String> topicIds, Set<String> examples) {
        CurriculumValidator v = new CurriculumValidator();
        v.ids("conceito", concepts, Model.LanguageConcept::id);
        Map<String, Model.LanguageConcept> byId = new HashMap<>();
        concepts.forEach(c -> byId.putIfAbsent(c.id(), c));
        for (Model.LanguageConcept c : concepts) {
            v.concept(c, topicIds, examples);
        }
        v.ids("trilha", tracks, Model.LanguageTrack::id);
        for (Model.LanguageTrack t : tracks) {
            String where = "trilha " + t.id();
            v.noTranslation(where, t.translation());
            if (!CONCEPT_LANGUAGES.contains(t.id())) {
                v.error(where + ": linguagem desconhecida (permitidas: " + CONCEPT_LANGUAGES + ")");
            }
            v.required(where, "title", t.title());
            v.required(where, "toolchain", t.toolchain());
            Set<String> seen = new HashSet<>();
            for (String id : t.concepts()) {
                Model.LanguageConcept c = byId.get(id);
                if (!seen.add(id)) {
                    v.error(where + ": conceito '" + id + "' repetido");
                } else if (c == null) {
                    v.error(where + ": concepts aponta para id inexistente '" + id + "'");
                } else if (c.languages().get(t.id()) != null && c.languages().get(t.id()).notApplicable() != null) {
                    v.error(where + ": conceito '" + id + "' é notApplicable para " + t.id() + " e não entra na trilha");
                }
            }
        }
        return v.errors;
    }

    private void concept(Model.LanguageConcept c, Set<String> topicIds, Set<String> examples) {
        String where = "conceito " + c.id();
        noTranslation(where, c.translation());
        required(where, "title", c.title());
        required(where, "mechanism", c.mechanism());
        nonEmpty(where, "topics", c.topics());
        refs(where, "topics", c.topics(), topicIds);
        if (c.compareQuestions().size() < 2 || c.compareQuestions().size() > 4) {
            error(where + ": compareQuestions deve ter de 2 a 4 perguntas (tem " + c.compareQuestions().size() + ")");
        }
        for (String lang : CONCEPT_LANGUAGES) {
            if (!c.languages().containsKey(lang)) {
                error(where + ": falta a linguagem " + lang + " em languages");
            }
        }
        for (var entry : c.languages().entrySet()) {
            String lang = entry.getKey();
            String at = where + ": " + lang + ":";
            if (!CONCEPT_LANGUAGES.contains(lang)) {
                error(where + ": linguagem desconhecida '" + lang + "' (permitidas: " + CONCEPT_LANGUAGES + ")");
                continue;
            }
            Model.ConceptLanguage l = entry.getValue();
            boolean anyField = l != null && java.util.stream.Stream.of(l.semantics(), l.pitfall(), l.example(), l.run(),
                    l.expectedOutput()).anyMatch(f -> f != null);
            if (l == null || (!anyField && l.notApplicable() == null)) {
                error(at + " preencha semantics, pitfall, example, run e expectedOutput, ou só notApplicable");
                continue;
            }
            if (l.notApplicable() != null) {
                if (l.notApplicable().isBlank()) {
                    error(at + " notApplicable precisa do motivo");
                }
                if (anyField) {
                    error(at + " notApplicable não pode vir com outros campos");
                }
                continue;
            }
            required(at, "semantics", l.semantics());
            required(at, "pitfall", l.pitfall());
            required(at, "run", l.run());
            required(at, "expectedOutput", l.expectedOutput());
            required(at, "example", l.example());
            String folder = "examples/" + c.id() + "/" + lang + "/";
            if (l.example() != null && !l.example().isBlank()) {
                if (!l.example().startsWith(folder) || l.example().contains("..")) {
                    error(at + " example deve ficar em " + folder + " (" + l.example() + ")");
                } else if (!examples.contains(l.example())) {
                    error(at + " arquivo de exemplo inexistente '" + l.example() + "'");
                }
            }
            String out = l.expectedOutput();
            if (out != null && !out.isBlank() && (!out.endsWith("\n") || out.endsWith("\n\n"))) {
                error(at + " expectedOutput deve terminar em uma única quebra de linha");
            }
        }
    }

    /**
     * Red e Blue compartilham a base (s14, redes, SO), nunca um ao outro: nem por dependsOn
     * de etapa, nem por pré-requisito de tópico, mesmo de forma indireta. related é permitido.
     */
    private void teamsStaySeparate(List<Stage> stages, List<Topic> topics) {
        Map<String, String> teamOfStage = new HashMap<>();
        stages.stream().filter(s -> s.team() != null && TEAMS.contains(s.team())).forEach(s -> teamOfStage.put(s.id(), s.team()));
        if (teamOfStage.isEmpty()) {
            return;
        }
        Map<String, List<String>> stageGraph = new HashMap<>();
        stages.forEach(s -> stageGraph.putIfAbsent(s.id(), s.dependsOn()));
        for (Stage s : stages) {
            String team = teamOfStage.get(s.id());
            if (team == null) {
                continue;
            }
            for (String dep : reachable(s.id(), stageGraph)) {
                String other = teamOfStage.get(dep);
                if (other != null && !other.equals(team)) {
                    error("etapa " + s.id() + " (" + team + "): dependsOn chega, direta ou indiretamente, à etapa "
                            + dep + " (" + other + "); Red e Blue não dependem um do outro");
                }
            }
        }
        Map<String, String> teamOfTopic = new HashMap<>();
        topics.forEach(t -> {
            String team = teamOfStage.get(t.stage());
            if (team != null) {
                teamOfTopic.putIfAbsent(t.id(), team);
            }
        });
        Map<String, List<String>> topicGraph = new HashMap<>();
        topics.forEach(t -> topicGraph.putIfAbsent(t.id(), t.prerequisites()));
        for (Topic t : topics) {
            String team = teamOfTopic.get(t.id());
            if (team == null) {
                continue;
            }
            for (String pre : reachable(t.id(), topicGraph)) {
                String other = teamOfTopic.get(pre);
                if (other != null && !other.equals(team)) {
                    error("tópico " + t.id() + " (" + team + "): pré-requisito '" + pre + "' é do time " + other
                            + "; Red e Blue não são pré-requisito um do outro (use related)");
                }
            }
        }
    }

    /** Nós alcançáveis a partir de start (sem incluir start); tolera ciclos, que são reportados à parte. */
    private static Set<String> reachable(String start, Map<String, List<String>> graph) {
        Set<String> seen = new java.util.LinkedHashSet<>();
        java.util.Deque<String> todo = new java.util.ArrayDeque<>(graph.getOrDefault(start, List.of()));
        while (!todo.isEmpty()) {
            String next = todo.pop();
            if (!next.equals(start) && seen.add(next)) {
                todo.addAll(graph.getOrDefault(next, List.of()));
            }
        }
        return seen;
    }

    private void topic(Topic t, Set<String> stageIds, Set<String> topicIds, Map<String, Resource> resources,
            Set<String> projectIds) {
        Set<String> resourceIds = resources.keySet();
        String where = "tópico " + t.id();
        noTranslation(where, t.translation());
        required(where, "title", t.title());
        required(where, "objective", t.objective());
        required(where, "whyItMatters", t.whyItMatters());
        oneOf(where, "status", t.status(), STATUS);
        if (!stageIds.contains(t.stage())) {
            error(where + ": etapa inexistente '" + t.stage() + "'");
        }
        refs(where, "prerequisites", t.prerequisites(), topicIds);
        refs(where, "related", t.related(), topicIds);
        if (t.prerequisites().contains(t.id())) {
            error(where + ": não pode ser pré-requisito de si mesmo");
        }
        if (t.resources() != null) {
            if (t.resources().start() != null && !resourceIds.contains(t.resources().start())) {
                error(where + ": recurso inicial inexistente '" + t.resources().start() + "'");
            }
            refs(where, "resources.deeper", t.resources().deeper(), resourceIds);
            for (String v : t.resources().videos()) {
                Resource r = resources.get(v);
                if (r == null) {
                    error(where + ": resources.videos aponta para id inexistente '" + v + "'");
                } else if (!"video".equals(r.format())) {
                    error(where + ": resources.videos '" + v + "' precisa ter format video");
                }
            }
        }
        if (t.experiment() != null && t.experiment().project() != null
                && !projectIds.contains(t.experiment().project())) {
            error(where + ": projeto inexistente '" + t.experiment().project() + "'");
        }
        // Drill-down 80/20: o kit mínimo e o aprofundamento para depois.
        for (Model.DeepDivePoint d : t.deepDive()) {
            if (d.title() == null || d.title().isBlank()) {
                error(where + ": deepDive com title vazio");
            }
            required(where, "deepDive.why", d.why());
            if (d.resource() != null && !resourceIds.contains(d.resource())) {
                error(where + ": deepDive aponta para recurso inexistente '" + d.resource() + "'");
            }
        }
        if (!t.kit().isEmpty() && (t.kit().size() < 3 || t.kit().size() > 7)) {
            error(where + ": kit deve ter de 3 a 7 itens (tem " + t.kit().size() + ")");
        }
        for (Model.KitItem k : t.kit()) {
            if (k.term() == null || k.term().isBlank()) {
                error(where + ": kit com term vazio");
            }
            required(where, "kit.use", k.use());
        }
        if (!"authored".equals(t.status())) {
            return;
        }
        // Tópicos "authored" precisam da página completa.
        required(where, "explanation", t.explanation());
        required(where, "firstAction", t.firstAction());
        nonEmpty(where, "misconceptions", t.misconceptions());
        nonEmpty(where, "reflectionQuestions", t.reflectionQuestions());
        nonEmpty(where, "completionCriteria", t.completionCriteria());
        nonEmpty(where, "evidencePrompts", t.evidencePrompts());
        if (t.resources() == null || t.resources().start() == null) {
            error(where + ": falta resources.start");
        }
        if (t.exercise() == null) {
            error(where + ": falta exercise");
        } else {
            required(where, "exercise.id", t.exercise().id());
            required(where, "exercise.title", t.exercise().title());
            required(where, "exercise.prediction", t.exercise().prediction());
            nonEmpty(where, "exercise.steps", t.exercise().steps());
            nonEmpty(where, "exercise.checks", t.exercise().checks());
        }
        if (t.experiment() == null) {
            error(where + ": falta experiment");
        } else {
            required(where, "experiment.title", t.experiment().title());
            nonEmpty(where, "experiment.steps", t.experiment().steps());
            nonEmpty(where, "experiment.observe", t.experiment().observe());
        }
    }

    /**
     * Seções de uma etapa: sem seções declaradas, nenhum tópico aponta para uma; com seções, todo tópico
     * aponta para uma existente, toda seção tem tópico, e cada seção forma um bloco contíguo na ordem
     * dos tópicos, com os blocos na ordem declarada (a Trilha agrupa sem reordenar).
     */
    private void sections(Stage s, List<Topic> stageTopics) {
        if (s.sections().isEmpty()) {
            for (Topic t : stageTopics) {
                if (t.section() != null) {
                    error("tópico " + t.id() + ": section '" + t.section() + "', mas a etapa " + s.id()
                            + " não declara sections");
                }
            }
            return;
        }
        List<String> declared = s.sections().stream().map(Model.Section::id).distinct().toList();
        List<String> runs = new ArrayList<>();
        for (Topic t : stageTopics) {
            if (t.section() == null || t.section().isBlank()) {
                error("tópico " + t.id() + ": falta section (a etapa " + s.id() + " declara sections)");
            } else if (!declared.contains(t.section())) {
                error("tópico " + t.id() + ": section inexistente '" + t.section() + "' na etapa " + s.id());
            } else if (runs.isEmpty() || !runs.getLast().equals(t.section())) {
                runs.add(t.section());
            }
        }
        for (String id : declared) {
            long blocks = runs.stream().filter(id::equals).count();
            if (blocks == 0) {
                error("etapa " + s.id() + ": seção " + id + " não tem nenhum tópico");
            } else if (blocks > 1) {
                error("etapa " + s.id() + ": os tópicos da seção " + id + " não estão contíguos na ordem da etapa");
            }
        }
        List<String> order = runs.stream().distinct().toList();
        if (!order.equals(declared.stream().filter(order::contains).toList())) {
            error("etapa " + s.id() + ": as seções aparecem na ordem " + order + ", diferente da ordem declarada "
                    + declared);
        }
    }

    private void resource(Resource r, Set<String> topicIds) {
        String where = "recurso " + r.id();
        noTranslation(where, r.translation());
        required(where, "title", r.title());
        required(where, "author", r.author());
        required(where, "why", r.why());
        if (r.url() == null || !r.url().startsWith("https://")) {
            error(where + ": url deve começar com https://");
        }
        oneOf(where, "language", r.language(), LANGUAGES);
        oneOf(where, "format", r.format(), FORMATS);
        oneOf(where, "difficulty", r.difficulty(), DIFFICULTY);
        oneOf(where, "access", r.access(), ACCESS);
        oneOf(where, "priority", r.priority(), PRIORITY);
        nonEmpty(where, "topics", r.topics());
        refs(where, "topics", r.topics(), topicIds);
        refs(where, "prerequisites", r.prerequisites(), topicIds);
        verification(where, r.verification());
    }

    private void course(Course c, Set<String> stageIds, Map<String, String> stageOfTopic, Set<String> resourceIds,
            Set<String> projectIds) {
        String where = "curso " + c.id();
        noTranslation(where, c.translation());
        // Cursos e recursos aparecem juntos na busca; o mesmo id nos dois confundiria a interface.
        if (resourceIds.contains(c.id())) {
            error(where + ": id colide com um recurso da biblioteca");
        }
        if (projectIds.contains(c.id())) {
            error(where + ": id colide com um projeto");
        }
        required(where, "title", c.title());
        required(where, "institution", c.institution());
        required(where, "platform", c.platform());
        required(where, "why", c.why());
        https(where, "url", c.url());
        c.altUrls().forEach(u -> https(where, "altUrls", u));
        oneOf(where, "language", c.language(), LANGUAGES);
        if (EXCLUDED_COURSE_ACCESS.contains(c.access())) {
            error(where + ": access '" + c.access() + "' não entra no catálogo; registre a exclusão no relatório");
        } else {
            oneOf(where, "access", c.access(), COURSE_ACCESS);
        }
        if (c.certificate() != null) {
            oneOf(where, "certificate", c.certificate(), CERTIFICATE);
        }
        if ("audit".equals(c.access()) && (c.caveat() == null || c.caveat().isBlank())) {
            error(where + ": access 'audit' exige caveat (o que a auditoria inclui muda com frequência)");
        }
        // Curso sem etapa não aparece em nenhum filtro do catálogo.
        nonEmpty(where, "stages", c.stages());
        refs(where, "stages", c.stages(), stageIds);
        refs(where, "prerequisites", c.prerequisites(), stageOfTopic.keySet());
        for (String topic : c.topics()) {
            String stage = stageOfTopic.get(topic);
            if (stage == null) {
                error(where + ": topics aponta para id inexistente '" + topic + "'");
            } else if (!c.stages().contains(stage)) {
                error(where + ": tópico '" + topic + "' é da etapa " + stage + ", que não está em stages");
            }
        }
        for (Model.CourseUnit u : c.units()) {
            required(where, "units.title", u.title());
            if (u.url() != null) {
                https(where, "units.url", u.url());
            }
            for (String topic : u.topics()) {
                if (!c.topics().contains(topic)) {
                    error(where + ": units '" + u.title() + "' cita tópico '" + topic + "' fora de topics do curso");
                }
            }
            if (u.resource() != null && !resourceIds.contains(u.resource())) {
                error(where + ": units.resource aponta para id inexistente '" + u.resource() + "'");
            }
        }
        verification(where, c.verification());
    }

    /** verified exige a data em que o link foi aberto; pending nunca tem data. */
    private void verification(String where, Model.Verification v) {
        if (v == null) {
            error(where + ": falta verification");
            return;
        }
        if ("verified".equals(v.status())) {
            try {
                LocalDate.parse(String.valueOf(v.checkedOn()));
            } catch (DateTimeParseException e) {
                error(where + ": verificação 'verified' exige checkedOn no formato AAAA-MM-DD");
            }
        } else if ("pending".equals(v.status())) {
            if (v.checkedOn() != null) {
                error(where + ": verificação 'pending' não pode ter checkedOn");
            }
        } else {
            error(where + ": verification.status deve ser 'verified' ou 'pending'");
        }
    }

    private void https(String where, String field, String url) {
        if (url == null || !url.startsWith("https://")) {
            error(where + ": " + field + " deve começar com https:// (" + url + ")");
        }
    }

    private void project(Project p, Set<String> topicIds) {
        String where = "projeto " + p.id();
        noTranslation(where, p.translation());
        required(where, "title", p.title());
        required(where, "question", p.question());
        required(where, "minimalVersion", p.minimalVersion());
        oneOf(where, "status", p.status(), STATUS);
        oneOf(where, "track", p.track(), TRACKS);
        nonEmpty(where, "topics", p.topics());
        refs(where, "topics", p.topics(), topicIds);
        refs(where, "prerequisites", p.prerequisites(), topicIds);
        nonEmpty(where, "milestones", p.milestones());
        Set<String> seen = new HashSet<>();
        for (Milestone m : p.milestones()) {
            if (m.id() == null || !ID.matcher(m.id()).matches()) {
                error(where + ": marco com id inválido '" + m.id() + "'");
            } else if (!seen.add(m.id())) {
                error(where + ": marco duplicado '" + m.id() + "'");
            }
            required(where, "milestone.title", m.title());
        }
        if ("authored".equals(p.status())) {
            if (p.practice() != null) {
                if (p.practice().references().isEmpty()) {
                    error(where + ": practice precisa de ao menos uma referência para redigitar");
                }
                for (Model.PracticeReference r : p.practice().references()) {
                    required(where, "practice.references.title", r.title());
                    if (r.url() == null || !r.url().startsWith("https://")) {
                        error(where + ": practice.references.url deve começar com https:// (" + r.url() + ")");
                    }
                }
            }
            nonEmpty(where, "extensions", p.extensions());
            nonEmpty(where, "constraints", p.constraints());
            nonEmpty(where, "edgeCases", p.edgeCases());
            nonEmpty(where, "failureExperiments", p.failureExperiments());
            nonEmpty(where, "tools", p.tools());
            nonEmpty(where, "acceptanceCriteria", p.acceptanceCriteria());
            nonEmpty(where, "evidence", p.evidence());
            nonEmpty(where, "reviewQuestions", p.reviewQuestions());
        }
    }

    private void policies(Policies p) {
        if (p == null) {
            error("policies.yaml vazio");
            return;
        }
        nonEmpty("políticas", "learningLoop", p.learningLoop());
        nonEmpty("políticas", "aiPolicy", p.aiPolicy());
        nonEmpty("políticas", "weeklyModes", p.weeklyModes());
        nonEmpty("políticas", "sessionTemplate", p.sessionTemplate());
        nonEmpty("políticas", "sessionRoles", p.sessionRoles());
        nonEmpty("políticas", "selfAssessmentLevels", p.selfAssessmentLevels());
    }

    /** translation é preenchido pelo loader; no YAML de origem seria um estado inventado. */
    private void noTranslation(String where, Model.Translation t) {
        if (t != null) {
            error(where + ": translation não pode vir do YAML (o loader preenche)");
        }
    }

    // --- utilitários ---------------------------------------------------------------

    private <T> Set<String> ids(String kind, List<T> items, Function<T, String> id) {
        Set<String> ids = new HashSet<>();
        for (T item : items) {
            String value = id.apply(item);
            if (value == null || !ID.matcher(value).matches()) {
                error(kind + " com id inválido '" + value + "' (use kebab-case minúsculo)");
            } else if (!ids.add(value)) {
                error(kind + " duplicado: " + value);
            }
        }
        return ids;
    }

    private <T> void acyclic(String what, List<T> items, Function<T, String> id, Function<T, List<String>> deps) {
        Map<String, List<String>> graph = new HashMap<>();
        items.forEach(i -> graph.put(id.apply(i), deps.apply(i)));
        Map<String, Integer> state = new HashMap<>(); // 1 = visitando, 2 = concluído
        for (String start : graph.keySet()) {
            if (hasCycle(start, graph, state)) {
                error("ciclo em " + what + " envolvendo '" + start + "'");
                return;
            }
        }
    }

    private boolean hasCycle(String node, Map<String, List<String>> graph, Map<String, Integer> state) {
        Integer s = state.get(node);
        if (s != null) {
            return s == 1;
        }
        state.put(node, 1);
        for (String next : graph.getOrDefault(node, List.of())) {
            if (hasCycle(next, graph, state)) {
                return true;
            }
        }
        state.put(node, 2);
        return false;
    }

    private void refs(String where, String field, List<String> refs, Set<String> known) {
        for (String ref : refs) {
            if (!known.contains(ref)) {
                error(where + ": " + field + " aponta para id inexistente '" + ref + "'");
            }
        }
    }

    private void required(String where, String field, String value) {
        if (value == null || value.isBlank()) {
            error(where + ": falta " + field);
        }
    }

    private void nonEmpty(String where, String field, List<?> value) {
        if (value == null || value.isEmpty()) {
            error(where + ": " + field + " não pode ser vazio");
        }
    }

    private void oneOf(String where, String field, String value, Set<String> allowed) {
        if (!allowed.contains(value)) {
            error(where + ": " + field + " = '" + value + "' (permitidos: " + allowed + ")");
        }
    }

    private void error(String message) {
        errors.add(message);
    }
}
