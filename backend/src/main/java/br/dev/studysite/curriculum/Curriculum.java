package br.dev.studysite.curriculum;

import br.dev.studysite.common.ApiException;
import br.dev.studysite.curriculum.Model.Area;
import br.dev.studysite.curriculum.Model.Course;
import br.dev.studysite.curriculum.Model.Policies;
import br.dev.studysite.curriculum.Model.Project;
import br.dev.studysite.curriculum.Model.Resource;
import br.dev.studysite.curriculum.Model.Stage;
import br.dev.studysite.curriculum.Model.Topic;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Índice em memória do currículo já validado. Imutável depois de carregado.
 *
 * <p>Existem dois: o original pt-BR (o bean que o resto da aplicação usa para validar IDs e
 * derivar progresso) e o en mesclado com content/i18n/en, obtido por {@link #localized(String)}.
 * Os IDs são idênticos nos dois; só os textos mudam.
 */
public final class Curriculum {

    /** Idiomas aceitos em ?lang=; pt-BR é o original. */
    public static final List<String> LANGUAGES = List.of("pt-BR", "en");

    private final List<Area> areas;
    private final Map<String, Stage> stages;
    private final Map<String, Topic> topics;
    private final Map<String, Resource> resources;
    private final Map<String, Project> projects;
    private final Map<String, Course> courses;
    private final Policies policies;
    private final Curriculum english;
    private final List<Model.LanguageTrack> languageTracks;
    private final Map<String, Model.LanguageConcept> concepts;
    private final Map<String, String> exampleSources;

    public Curriculum(List<Area> areas, List<Stage> stages, List<Topic> topics, List<Resource> resources,
            List<Project> projects, Policies policies, List<Course> courses) {
        this(areas, stages, topics, resources, projects, policies, courses, Model.Languages.EMPTY, null);
    }

    /** english: o mesmo currículo com o overlay en aplicado (null = sem variante, localized devolve este). */
    Curriculum(List<Area> areas, List<Stage> stages, List<Topic> topics, List<Resource> resources,
            List<Project> projects, Policies policies, List<Course> courses, Model.Languages languages,
            Curriculum english) {
        this.english = english;
        this.languageTracks = languages.tracks();
        this.concepts = index(languages.concepts(), Model.LanguageConcept::id);
        this.exampleSources = languages.sources();
        this.areas = List.copyOf(areas);
        this.stages = index(stages.stream().sorted(Comparator.comparingInt(Stage::order)).toList(), Stage::id);
        this.topics = index(topics, Topic::id);
        this.resources = index(resources, Resource::id);
        this.projects = index(projects, Project::id);
        this.courses = index(courses, Course::id);
        this.policies = policies;
    }

    private static <T> Map<String, T> index(List<T> items, Function<T, String> id) {
        return items.stream().collect(Collectors.toMap(id, t -> t, (a, b) -> a, LinkedHashMap::new));
    }

    /**
     * Variante no idioma pedido: null ou pt-BR devolvem o original; en devolve o mesclado.
     * Outro valor é 400, para o cliente não receber pt-BR achando que pediu outro idioma.
     */
    public Curriculum localized(String lang) {
        if (lang == null || "pt-BR".equals(lang)) {
            return this;
        }
        if ("en".equals(lang)) {
            return english == null ? this : english;
        }
        throw ApiException.badRequest("Idioma não suportado: " + lang + " (use pt-BR ou en)",
                "Unsupported language: " + lang + " (use pt-BR or en)");
    }

    /** Áreas na ordem de content/areas.yaml. */
    public List<Area> areas() {
        return areas;
    }

    public Collection<Stage> stages() {
        return stages.values();
    }

    public Collection<Topic> topics() {
        return topics.values();
    }

    public Collection<Resource> resources() {
        return resources.values();
    }

    public Collection<Project> projects() {
        return projects.values();
    }

    /** Cursos completos do catálogo (só acesso open, free-enrollment ou audit; o validator garante). */
    public Collection<Course> courses() {
        return courses.values();
    }

    public Optional<Course> course(String id) {
        return Optional.ofNullable(courses.get(id));
    }

    /** Trilhas por linguagem (c, java, javascript, typescript, python), na ordem de tracks.yaml. */
    public List<Model.LanguageTrack> languageTracks() {
        return languageTracks;
    }

    public Collection<Model.LanguageConcept> concepts() {
        return concepts.values();
    }

    public Optional<Model.LanguageConcept> concept(String id) {
        return Optional.ofNullable(concepts.get(id));
    }

    /** Código do arquivo de exemplo (caminho relativo a content/languages/), lido na carga. */
    public Optional<String> exampleSource(String path) {
        return Optional.ofNullable(path == null ? null : exampleSources.get(path));
    }

    Model.Languages languages() {
        return new Model.Languages(languageTracks, List.copyOf(concepts.values()), exampleSources);
    }

    public Policies policies() {
        return policies;
    }

    public Optional<Topic> topic(String id) {
        return Optional.ofNullable(topics.get(id));
    }

    public Optional<Resource> resource(String id) {
        return Optional.ofNullable(resources.get(id));
    }

    public Optional<Project> project(String id) {
        return Optional.ofNullable(projects.get(id));
    }

    public Optional<Stage> stage(String id) {
        return Optional.ofNullable(stages.get(id));
    }

    /** Valida um topic_id vindo de uma requisição (null é permitido). */
    public void checkTopic(String id) {
        if (id != null && !topics.containsKey(id)) {
            throw ApiException.badRequest("Tópico desconhecido: " + id, "Unknown topic: " + id);
        }
    }

    public void checkStage(String id) {
        if (id != null && !stages.containsKey(id)) {
            throw ApiException.badRequest("Etapa desconhecida: " + id, "Unknown stage: " + id);
        }
    }

    public void checkResource(String id) {
        if (id != null && !resources.containsKey(id)) {
            throw ApiException.badRequest("Recurso desconhecido: " + id, "Unknown resource: " + id);
        }
    }

    public Project requireProject(String id) {
        return project(id).orElseThrow(() -> ApiException.badRequest("Projeto desconhecido: " + id, "Unknown project: " + id));
    }

    public void checkMilestone(String projectId, String milestoneId) {
        if (milestoneId == null) {
            return;
        }
        if (projectId == null || requireProject(projectId).milestones().stream()
                .noneMatch(m -> m.id().equals(milestoneId))) {
            throw ApiException.badRequest("Marco desconhecido para este projeto: " + milestoneId,
                    "Unknown milestone for this project: " + milestoneId);
        }
    }
}
