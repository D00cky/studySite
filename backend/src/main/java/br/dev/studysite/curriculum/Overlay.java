package br.dev.studysite.curriculum;

import java.lang.reflect.ParameterizedType;
import java.lang.reflect.RecordComponent;
import java.lang.reflect.Type;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Overlay de tradução: content/i18n/&lt;lang&gt;/ espelha a estrutura de content/, mas só com os
 * campos traduzíveis de cada entidade e o estado da revisão. url, author, section, verification e
 * IDs de referência ficam só no original (o mapper estrito rejeita esses campos aqui).
 *
 * <p>O merge é campo a campo: o que o overlay não traz continua em pt-BR e é listado em
 * {@link Model.Translation#fallback()}. Listas de objetos se casam por id (marcos) ou por posição
 * (kit, deepDive, misconceptions); o validator garante as mesmas contagens e os mesmos ids.
 */
final class Overlay {

    private Overlay() {
    }

    /** reviewed exige reviewedBy e reviewedOn; draft (o único que agentes escrevem) nunca tem data. */
    record Review(String status, String reviewedBy, String reviewedOn) {
    }

    record AreaText(String id, String title, String description, Review review) {
    }

    /** sections casa por id com o original (como os marcos): mesmos ids, ordem livre; o id não se traduz. */
    record StageText(String id, String title, String summary, List<SectionText> sections, Review review) {
        StageText(String id, String title, String summary, Review review) {
            this(id, title, summary, null, review);
        }
    }

    record SectionText(String id, String title, String summary) {
    }

    record TopicText(String id, String title, String objective, String whyItMatters, String explanation,
            List<MisconceptionText> misconceptions, ExerciseText exercise, ExperimentText experiment,
            List<String> reflectionQuestions, List<String> completionCriteria, List<String> evidencePrompts,
            String firstAction, List<DeepDiveText> deepDive, List<KitText> kit, Review review) {
    }

    record MisconceptionText(String claim, String correction) {
    }

    record ExerciseText(String title, String prediction, List<String> steps, List<String> checks) {
    }

    record ExperimentText(String title, List<String> steps, List<String> observe) {
    }

    /** resource (id da biblioteca) não é traduzível; vem do original pela posição. */
    record DeepDiveText(String title, String why) {
    }

    /** term costuma ser comando ou nome técnico; traduza só quando for texto. */
    record KitText(String term, String use) {
    }

    /** Título, autor e seção são da fonte; só o "por que ler" é nosso e traduzível. */
    record ResourceText(String id, String why, Review review) {
    }

    record ProjectText(String id, String title, String question, String minimalVersion, List<String> extensions,
            List<String> constraints, List<MilestoneText> milestones, List<String> edgeCases,
            List<String> failureExperiments, List<String> tools, List<String> acceptanceCriteria,
            List<String> evidence, List<String> reviewQuestions, PracticeText practice, Review review) {
    }

    record MilestoneText(String id, String title, String description) {
    }

    /** As referências (título, autor, url, licença) são da fonte; só a orientação é traduzível. */
    record PracticeText(String guidance) {
    }

    /** Título e unidades são nomes oficiais do curso; traduz-se o que é texto nosso. */
    record CourseText(String id, String why, String caveat, String effort, String prerequisitesNote, Review review) {
    }

    /** Código, comando e saída do exemplo não se traduzem; só o texto que explica o mecanismo. */
    record ConceptText(String id, String title, String mechanism, List<String> compareQuestions,
            Map<String, ConceptLanguageText> languages, Review review) {
    }

    record ConceptLanguageText(String semantics, String pitfall, String notApplicable) {
    }

    record TrackText(String id, String title, String toolchain, Review review) {
    }

    /** Tudo que um idioma traduz; listas ausentes ficam vazias. */
    record Content(List<AreaText> areas, List<StageText> stages, List<TopicText> topics,
            List<ResourceText> resources, List<ProjectText> projects, List<CourseText> courses,
            List<TrackText> tracks, List<ConceptText> concepts) {
        Content {
            areas = Model.list(areas);
            stages = Model.list(stages);
            topics = Model.list(topics);
            resources = Model.list(resources);
            projects = Model.list(projects);
            courses = Model.list(courses);
            tracks = Model.list(tracks);
            concepts = Model.list(concepts);
        }

        Content(List<AreaText> areas, List<StageText> stages, List<TopicText> topics, List<ResourceText> resources,
                List<ProjectText> projects, List<CourseText> courses) {
            this(areas, stages, topics, resources, projects, courses, null, null);
        }

        Content withLanguages(List<TrackText> tracks, List<ConceptText> concepts) {
            return new Content(areas, stages, topics, resources, projects, courses, tracks, concepts);
        }

        static final Content EMPTY = new Content(null, null, null, null, null, null, null, null);
    }

    // --- comparação com o original ---------------------------------------------------------

    /** Diferenças estruturais entre original e overlay, já com caminhos legíveis (ex.: exercise.steps). */
    record Diff(List<String> fallback, List<String> sizeMismatches, List<String> idMismatches, List<String> noOriginal) {
    }

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Set<String> NOT_TEXT = Set.of("id", "review");

    static Diff compare(Object original, Object overlay) {
        Diff d = new Diff(new ArrayList<>(), new ArrayList<>(), new ArrayList<>(), new ArrayList<>());
        compare(JSON.valueToTree(original), JSON.valueToTree(overlay), overlay.getClass(), "", d);
        return d;
    }

    private static void compare(JsonNode pt, JsonNode ov, Class<?> type, String path, Diff d) {
        for (RecordComponent c : type.getRecordComponents()) {
            String name = c.getName();
            if (NOT_TEXT.contains(name)) {
                continue;
            }
            String here = path + name;
            JsonNode o = ov.get(name);
            JsonNode p = pt.get(name);
            if (absent(o)) {
                if (!absent(p)) {
                    d.fallback().add(here);
                }
                continue;
            }
            if (absent(p)) {
                d.noOriginal().add(here);
                continue;
            }
            if (c.getType() == Map.class) {
                // Mapa por chave (languages.c, languages.java...): chave nova é erro, chave ausente é fallback.
                Class<?> value = typeArgument(c.getGenericType(), 1);
                for (var entry : p.properties()) {
                    if (absent(o.get(entry.getKey()))) {
                        d.fallback().add(here + "." + entry.getKey());
                    }
                }
                for (var entry : o.properties()) {
                    JsonNode base = p.get(entry.getKey());
                    if (absent(base)) {
                        d.noOriginal().add(here + "." + entry.getKey());
                    } else if (value.isRecord()) {
                        compare(base, entry.getValue(), value, here + "." + entry.getKey() + ".", d);
                    }
                }
            } else if (c.getType() == List.class) {
                Class<?> element = typeArgument(c.getGenericType(), 0);
                if (p.size() != o.size()) {
                    d.sizeMismatches().add(here + " tem " + o.size() + " itens, o original tem " + p.size());
                    continue;
                }
                if (!element.isRecord()) {
                    continue;
                }
                if (hasId(element)) {
                    Set<String> ptIds = ids(p);
                    Set<String> ovIds = ids(o);
                    if (!ptIds.equals(ovIds)) {
                        d.idMismatches().add(here + " tem ids " + ovIds + ", o original tem " + ptIds);
                        continue;
                    }
                    Map<String, JsonNode> byId = byId(p);
                    for (JsonNode item : o) {
                        String id = item.get("id").asString();
                        compare(byId.get(id), item, element, here + "[" + id + "].", d);
                    }
                } else {
                    for (int i = 0; i < o.size(); i++) {
                        compare(p.get(i), o.get(i), element, here + "[" + i + "].", d);
                    }
                }
            } else if (c.getType().isRecord()) {
                compare(p, o, c.getType(), here + ".", d);
            }
        }
    }

    // --- merge -------------------------------------------------------------------------------

    /**
     * Aplica o overlay sobre o original e devolve uma cópia do tipo original com translation
     * preenchido. Sem overlay, a cópia fica idêntica ao original com status missing.
     */
    static <T> T merge(T original, Object overlay, String lang, Class<T> type) {
        ObjectNode merged = (ObjectNode) JSON.valueToTree(original);
        Model.Translation translation;
        if (overlay == null) {
            translation = new Model.Translation(lang, "missing", null);
        } else {
            mergeInto(merged, JSON.valueToTree(overlay));
            List<String> fallback = compare(original, overlay).fallback();
            translation = new Model.Translation(lang, reviewOf(overlay).status(),
                    fallback.isEmpty() ? null : List.copyOf(fallback));
        }
        merged.set("translation", JSON.valueToTree(translation));
        return JSON.treeToValue(merged, type);
    }

    /** Cópia do original pt-BR marcada como fonte. */
    static <T> T asSource(T original, Class<T> type) {
        ObjectNode node = (ObjectNode) JSON.valueToTree(original);
        node.set("translation", JSON.valueToTree(Model.Translation.SOURCE));
        return JSON.treeToValue(node, type);
    }

    private static void mergeInto(ObjectNode target, JsonNode overlay) {
        for (var field : overlay.properties()) {
            String name = field.getKey();
            JsonNode value = field.getValue();
            if (NOT_TEXT.contains(name) || absent(value)) {
                continue;
            }
            JsonNode current = target.get(name);
            if (current instanceof ObjectNode obj && value.isObject()) {
                mergeInto(obj, value);
            } else if (current instanceof ArrayNode arr && value.isArray() && value.size() == arr.size()
                    && !value.isEmpty() && value.get(0).isObject()) {
                boolean matchById = value.get(0).has("id");
                Map<String, JsonNode> byId = matchById ? byId(arr) : Map.of();
                for (int i = 0; i < value.size(); i++) {
                    JsonNode item = value.get(i);
                    JsonNode base = matchById ? byId.get(item.get("id").asString()) : arr.get(i);
                    if (base instanceof ObjectNode baseObj) {
                        mergeInto(baseObj, item);
                    }
                }
            } else {
                target.set(name, value);
            }
        }
    }

    static Review reviewOf(Object overlay) {
        return switch (overlay) {
            case AreaText a -> a.review();
            case StageText s -> s.review();
            case TopicText t -> t.review();
            case ResourceText r -> r.review();
            case ProjectText p -> p.review();
            case CourseText c -> c.review();
            case ConceptText c -> c.review();
            case TrackText t -> t.review();
            default -> throw new IllegalArgumentException(overlay.getClass().getName());
        };
    }

    /** Índice por id; ids repetidos no overlay ficam com o primeiro (o validator já acusa). */
    static <T> Map<String, T> index(List<T> items, Function<T, String> id) {
        return items.stream().filter(i -> id.apply(i) != null)
                .collect(Collectors.toMap(id, i -> i, (a, b) -> a));
    }

    // --- utilitários -------------------------------------------------------------------------

    private static boolean absent(JsonNode n) {
        return n == null || n.isNull() || (n.isArray() && n.isEmpty()) || (n.isString() && n.asString().isBlank());
    }

    private static boolean hasId(Class<?> record) {
        for (RecordComponent c : record.getRecordComponents()) {
            if (c.getName().equals("id")) {
                return true;
            }
        }
        return false;
    }

    private static Class<?> typeArgument(Type generic, int index) {
        Type arg = ((ParameterizedType) generic).getActualTypeArguments()[index];
        return arg instanceof Class<?> cls ? cls : Object.class;
    }

    private static Set<String> ids(JsonNode array) {
        Set<String> ids = new LinkedHashSet<>();
        array.forEach(n -> ids.add(n.path("id").asString()));
        return ids;
    }

    private static Map<String, JsonNode> byId(JsonNode array) {
        Map<String, JsonNode> map = new java.util.HashMap<>();
        array.forEach(n -> map.putIfAbsent(n.path("id").asString(), n));
        return map;
    }
}
