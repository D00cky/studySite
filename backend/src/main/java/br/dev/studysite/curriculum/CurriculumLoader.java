package br.dev.studysite.curriculum;

import br.dev.studysite.curriculum.Model.Area;
import br.dev.studysite.curriculum.Model.Course;
import br.dev.studysite.curriculum.Model.Policies;
import br.dev.studysite.curriculum.Model.Project;
import br.dev.studysite.curriculum.Model.Resource;
import br.dev.studysite.curriculum.Model.Stage;
import br.dev.studysite.curriculum.Model.Topic;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Stream;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.dataformat.yaml.YAMLMapper;

/**
 * Lê content/ do disco e valida tudo antes de o servidor aceitar requisições.
 *
 * <pre>
 * content/
 *   areas.yaml        grandes áreas (cs, se, cyber)
 *   stages.yaml       etapas e ramos (cada uma com area)
 *   topics/*.yaml     tópicos (um arquivo por etapa)
 *   resources.yaml    biblioteca curada (+ resources/*.yaml, opcional)
 *   projects.yaml     projetos (+ projects/*.yaml, opcional)
 *   policies.yaml     ciclo de aprendizagem, política de IA, rotina, papéis
 *   courses.yaml      cursos completos (opcional; ausente = nenhum curso)
 *   i18n/en/          overlay de tradução (opcional; ausente = tudo "missing" em en)
 *     areas.yaml, stages.yaml, topics/*.yaml, resources.yaml (+ resources/*.yaml),
 *     projects.yaml (+ projects/*.yaml), courses.yaml
 * </pre>
 */
public final class CurriculumLoader {

    private static final ObjectMapper YAML = YAMLMapper.builder()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .enable(DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES)
            .build();

    private CurriculumLoader() {
    }

    public static Curriculum load(Path dir) {
        List<Area> areas = read(dir.resolve("areas.yaml"), new TypeReference<List<Area>>() { });
        List<Stage> stages = read(dir.resolve("stages.yaml"), new TypeReference<>() { });
        List<Resource> resources = new ArrayList<>(read(dir.resolve("resources.yaml"), new TypeReference<List<Resource>>() { }));
        resources.addAll(readAll(dir.resolve("resources"), new TypeReference<List<Resource>>() { }));
        List<Project> projects = new ArrayList<>(read(dir.resolve("projects.yaml"), new TypeReference<List<Project>>() { }));
        projects.addAll(readAll(dir.resolve("projects"), new TypeReference<List<Project>>() { }));
        Policies policies = read(dir.resolve("policies.yaml"), new TypeReference<>() { });
        List<Topic> topics = readAll(dir.resolve("topics"), new TypeReference<List<Topic>>() { });
        List<Course> courses = readOptional(dir.resolve("courses.yaml"), new TypeReference<List<Course>>() { });

        List<String> errors = CurriculumValidator.validate(areas, stages, topics, resources, projects, policies, courses);
        if (!errors.isEmpty()) {
            throw new InvalidCurriculumException(errors);
        }
        Model.Languages languages = readLanguages(dir.resolve("languages"), topics);
        Curriculum original = new Curriculum(areas, stages, topics, resources, projects, policies, courses, languages,
                null);

        Overlay.Content en = readOverlay(dir.resolve("i18n/en"));
        List<String> overlayErrors = CurriculumValidator.validateOverlay("en", original, en);
        if (!overlayErrors.isEmpty()) {
            throw new InvalidCurriculumException(overlayErrors);
        }
        Curriculum english = new Curriculum(
                translate(areas, en.areas(), Area::id, Overlay.AreaText::id, Area.class),
                translate(stages, en.stages(), Stage::id, Overlay.StageText::id, Stage.class),
                translate(topics, en.topics(), Topic::id, Overlay.TopicText::id, Topic.class),
                translate(resources, en.resources(), Resource::id, Overlay.ResourceText::id, Resource.class),
                translate(projects, en.projects(), Project::id, Overlay.ProjectText::id, Project.class),
                policies,
                translate(courses, en.courses(), Course::id, Overlay.CourseText::id, Course.class),
                new Model.Languages(
                        translate(languages.tracks(), en.tracks(), Model.LanguageTrack::id, Overlay.TrackText::id,
                                Model.LanguageTrack.class),
                        translate(languages.concepts(), en.concepts(), Model.LanguageConcept::id,
                                Overlay.ConceptText::id, Model.LanguageConcept.class),
                        languages.sources()),
                null);
        return new Curriculum(source(areas, Area.class), source(stages, Stage.class), source(topics, Topic.class),
                source(resources, Resource.class), source(projects, Project.class), policies,
                source(courses, Course.class),
                new Model.Languages(source(languages.tracks(), Model.LanguageTrack.class),
                        source(languages.concepts(), Model.LanguageConcept.class), languages.sources()),
                english);
    }

    /**
     * content/languages/ (opcional): tracks.yaml, concepts/&lt;id&gt;.yaml (um conceito por arquivo, id =
     * nome do arquivo) e examples/&lt;conceito&gt;/&lt;linguagem&gt;/. O código dos exemplos citados é lido
     * aqui para a API embutir na resposta.
     */
    private static Model.Languages readLanguages(Path folder, List<Topic> topics) {
        if (!Files.isDirectory(folder)) {
            return Model.Languages.EMPTY;
        }
        List<String> errors = new ArrayList<>();
        List<Model.LanguageTrack> tracks = readOptional(folder.resolve("tracks.yaml"),
                new TypeReference<List<Model.LanguageTrack>>() { });
        List<Model.LanguageConcept> concepts = new ArrayList<>();
        for (Path file : yamlFiles(folder.resolve("concepts"))) {
            Model.LanguageConcept c = read(file, new TypeReference<Model.LanguageConcept>() { });
            String expected = file.getFileName().toString().replaceFirst("\\.yaml$", "");
            if (c == null) {
                errors.add(file + ": arquivo vazio");
                continue;
            }
            if (!expected.equals(c.id())) {
                errors.add(file + ": id '" + c.id() + "' deve ser igual ao nome do arquivo (" + expected + ")");
            }
            concepts.add(c);
        }
        Set<String> examples = new HashSet<>();
        Path examplesDir = folder.resolve("examples");
        if (Files.isDirectory(examplesDir)) {
            // Files.walk não segue links; um symlink aqui é erro, nunca exemplo (poderia servir arquivo de fora).
            try (Stream<Path> files = Files.walk(examplesDir)) {
                for (Path f : files.toList()) {
                    String rel = folder.relativize(f).toString().replace('\\', '/');
                    if (Files.isSymbolicLink(f)) {
                        errors.add(rel + ": symlink não é permitido em languages/examples/");
                    } else if (Files.isRegularFile(f, LinkOption.NOFOLLOW_LINKS)) {
                        examples.add(rel);
                    }
                }
            } catch (IOException e) {
                throw new UncheckedIOException("Não foi possível listar " + examplesDir, e);
            }
        }
        Set<String> topicIds = new HashSet<>();
        topics.forEach(t -> topicIds.add(t.id()));
        errors.addAll(CurriculumValidator.validateLanguages(tracks, concepts, topicIds, examples));
        if (!errors.isEmpty()) {
            throw new InvalidCurriculumException(errors);
        }
        Map<String, String> sources = new HashMap<>();
        for (Model.LanguageConcept c : concepts) {
            for (Map.Entry<String, Model.ConceptLanguage> entry : c.languages().entrySet()) {
                String example = entry.getValue().example();
                if (example == null) {
                    continue;
                }
                try {
                    // Defesa extra: o caminho real precisa ficar dentro de examples/<conceito>/<linguagem>/
                    // (pega, por exemplo, examples/ ou um diretório intermediário trocado por symlink).
                    Path allowed = folder.toRealPath().resolve("examples").resolve(c.id()).resolve(entry.getKey());
                    Path real = folder.resolve(example).toRealPath();
                    if (!real.startsWith(allowed)) {
                        errors.add(example + ": caminho real " + real + " fica fora de examples/" + c.id() + "/"
                                + entry.getKey() + "/ (symlink?)");
                        continue;
                    }
                    sources.put(example, Files.readString(real));
                } catch (IOException e) {
                    throw new UncheckedIOException("Não foi possível ler " + example, e);
                }
            }
        }
        if (!errors.isEmpty()) {
            throw new InvalidCurriculumException(errors);
        }
        return new Model.Languages(tracks, concepts, sources);
    }

    private static <T, O> List<T> translate(List<T> items, List<O> overlay, Function<T, String> id,
            Function<O, String> overlayId, Class<T> type) {
        Map<String, O> byId = Overlay.index(overlay, overlayId);
        return items.stream().map(i -> Overlay.merge(i, byId.get(id.apply(i)), "en", type)).toList();
    }

    private static <T> List<T> source(List<T> items, Class<T> type) {
        return items.stream().map(i -> Overlay.asSource(i, type)).toList();
    }

    /** Overlay de um idioma; o diretório e cada arquivo são opcionais. */
    private static Overlay.Content readOverlay(Path folder) {
        if (!Files.isDirectory(folder)) {
            return Overlay.Content.EMPTY;
        }
        List<Overlay.ResourceText> resources = new ArrayList<>(
                readOptional(folder.resolve("resources.yaml"), new TypeReference<List<Overlay.ResourceText>>() { }));
        resources.addAll(readAll(folder.resolve("resources"), new TypeReference<List<Overlay.ResourceText>>() { }));
        List<Overlay.ProjectText> projects = new ArrayList<>(
                readOptional(folder.resolve("projects.yaml"), new TypeReference<List<Overlay.ProjectText>>() { }));
        projects.addAll(readAll(folder.resolve("projects"), new TypeReference<List<Overlay.ProjectText>>() { }));
        return new Overlay.Content(
                readOptional(folder.resolve("areas.yaml"), new TypeReference<List<Overlay.AreaText>>() { }),
                readOptional(folder.resolve("stages.yaml"), new TypeReference<List<Overlay.StageText>>() { }),
                readAll(folder.resolve("topics"), new TypeReference<List<Overlay.TopicText>>() { }),
                resources, projects,
                readOptional(folder.resolve("courses.yaml"), new TypeReference<List<Overlay.CourseText>>() { }),
                readOptional(folder.resolve("languages/tracks.yaml"), new TypeReference<List<Overlay.TrackText>>() { }),
                yamlFiles(folder.resolve("languages/concepts")).stream()
                        .map(f -> read(f, new TypeReference<Overlay.ConceptText>() { })).toList());
    }

    private static List<Path> yamlFiles(Path folder) {
        if (!Files.isDirectory(folder)) {
            return List.of();
        }
        try (Stream<Path> files = Files.list(folder)) {
            return files.filter(f -> f.toString().endsWith(".yaml")).sorted().toList();
        } catch (IOException e) {
            throw new UncheckedIOException("Não foi possível listar " + folder, e);
        }
    }

    /** Lê todos os .yaml de um diretório (em ordem de nome); diretório ausente = lista vazia. */
    private static <T> List<T> readAll(Path folder, TypeReference<List<T>> type) {
        if (!Files.isDirectory(folder)) {
            return List.of();
        }
        List<T> all = new ArrayList<>();
        try (Stream<Path> files = Files.list(folder)) {
            for (Path file : files.filter(f -> f.toString().endsWith(".yaml")).sorted().toList()) {
                List<T> fromFile = read(file, type);
                if (fromFile != null) {
                    all.addAll(fromFile);
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Não foi possível listar " + folder, e);
        }
        return all;
    }

    /** Arquivo de lista opcional: ausente ou vazio = lista vazia. */
    private static <T> List<T> readOptional(Path file, TypeReference<List<T>> type) {
        if (!Files.isRegularFile(file)) {
            return List.of();
        }
        List<T> items = read(file, type);
        return items == null ? List.of() : items;
    }

    private static <T> T read(Path file, TypeReference<T> type) {
        try {
            return YAML.readValue(file.toFile(), type);
        } catch (RuntimeException e) {
            throw new InvalidCurriculumException(List.of(file + ": " + e.getMessage()));
        }
    }

    public static final class InvalidCurriculumException extends RuntimeException {
        private final List<String> errors;

        InvalidCurriculumException(List<String> errors) {
            super("Conteúdo curricular inválido:\n - " + String.join("\n - ", errors));
            this.errors = List.copyOf(errors);
        }

        public List<String> errors() {
            return errors;
        }
    }
}
