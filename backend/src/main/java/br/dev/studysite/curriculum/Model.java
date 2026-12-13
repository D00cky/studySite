package br.dev.studysite.curriculum;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Tipos do conteúdo curricular, lidos de content/*.yaml.
 *
 * <p>Os IDs são estáveis: a atividade das pessoas no banco aponta para eles, então
 * renomear um ID exige migração de dados. Campos de texto são em português; termos
 * técnicos permanecem em inglês.
 */
public final class Model {

    private Model() {
    }

    /** Listas ausentes no YAML viram listas vazias e imutáveis. */
    static <T> List<T> list(List<T> items) {
        return items == null ? List.of() : List.copyOf(items);
    }

    /**
     * Estado da tradução de uma entidade na resposta. Nunca vem do YAML de origem: o loader preenche.
     * lang é o idioma pedido; status é source (pt-BR original), reviewed, draft ou missing (tudo em
     * pt-BR). fallback lista os caminhos de campos servidos em pt-BR num draft parcial (null se nenhum).
     */
    public record Translation(String lang, String status, List<String> fallback) {
        public static final Translation SOURCE = new Translation("pt-BR", "source", null);
    }

    /** Grande área do roadmap (cs, se, cyber), lida de content/areas.yaml na ordem do arquivo. */
    public record Area(String id, String title, String description, Translation translation) {
        public Area(String id, String title, String description) {
            this(id, title, description, null);
        }
    }

    /**
     * Etapa do tronco comum ("core") ou ramo opcional ("branch"). area é obrigatória; team
     * (red | blue) só existe nos ramos da área cyber, e os dois times nunca dependem um do outro.
     */
    public record Stage(
            String id,
            int order,
            String kind,
            String title,
            String summary,
            String status,
            String area,
            String team,
            List<String> dependsOn,
            List<String> mathThreads,
            List<String> crossCutting,
            List<Section> sections,
            Translation translation) {
        public Stage(String id, int order, String kind, String title, String summary, String status, String area,
                String team, List<String> dependsOn, List<String> mathThreads, List<String> crossCutting) {
            this(id, order, kind, title, summary, status, area, team, dependsOn, mathThreads, crossCutting, null,
                    null);
        }

        public Stage {
            dependsOn = list(dependsOn);
            mathThreads = list(mathThreads);
            crossCutting = list(crossCutting);
            sections = list(sections);
        }
    }

    /**
     * Seção nomeada dentro de uma etapa (ex.: "Recon e enumeração" no ramo Red Team). Opcional: quando a
     * etapa declara seções, todo tópico dela aponta para uma, e os tópicos de cada seção ficam contíguos
     * na ordem da etapa, na ordem em que as seções foram declaradas. id é estável; title e summary
     * são traduzíveis no overlay.
     */
    public record Section(String id, String title, String summary) {
    }

    public record Topic(
            String id,
            String stage,
            String section,
            String title,
            String status,
            String objective,
            String whyItMatters,
            List<String> prerequisites,
            List<String> related,
            List<String> mathThreads,
            String explanation,
            List<Misconception> misconceptions,
            TopicResources resources,
            Exercise exercise,
            Experiment experiment,
            List<String> reflectionQuestions,
            List<String> completionCriteria,
            List<String> evidencePrompts,
            String firstAction,
            List<DeepDivePoint> deepDive,
            List<KitItem> kit,
            Translation translation) {
        public Topic(String id, String stage, String title, String status, String objective, String whyItMatters,
                List<String> prerequisites, List<String> related, List<String> mathThreads, String explanation,
                List<Misconception> misconceptions, TopicResources resources, Exercise exercise, Experiment experiment,
                List<String> reflectionQuestions, List<String> completionCriteria, List<String> evidencePrompts,
                String firstAction, List<DeepDivePoint> deepDive, List<KitItem> kit) {
            this(id, stage, null, title, status, objective, whyItMatters, prerequisites, related, mathThreads,
                    explanation, misconceptions, resources, exercise, experiment, reflectionQuestions, completionCriteria,
                    evidencePrompts, firstAction, deepDive, kit, null);
        }

        public Topic {
            deepDive = list(deepDive);
            kit = list(kit);
            prerequisites = list(prerequisites);
            related = list(related);
            mathThreads = list(mathThreads);
            misconceptions = list(misconceptions);
            reflectionQuestions = list(reflectionQuestions);
            completionCriteria = list(completionCriteria);
            evidencePrompts = list(evidencePrompts);
        }
    }

    public record Misconception(String claim, String correction) {
    }

    /**
     * Kit mínimo (80/20): o comando, ferramenta ou conceito que resolve a maior parte do
     * dia a dia, e para que ele serve. Ex.: term "git commit -m", use "grava um snapshot".
     */
    public record KitItem(String term, String use) {
    }

    /**
     * Camada de aprofundamento da lição (drill-down): assuntos avançados para estudar
     * depois do essencial. resource é opcional e aponta para a biblioteca.
     */
    public record DeepDivePoint(String title, String why, String resource) {
    }

    /** videos: recursos de formato "video" (aulas, Akitando, palestras) para contextualizar a lição. */
    public record TopicResources(String start, List<String> deeper, List<String> videos) {
        public TopicResources {
            deeper = list(deeper);
            videos = list(videos);
        }
    }

    public record Exercise(String id, String title, String prediction, List<String> steps, List<String> checks) {
        public Exercise {
            steps = list(steps);
            checks = list(checks);
        }
    }

    public record Experiment(String title, String project, List<String> steps, List<String> observe) {
        public Experiment {
            steps = list(steps);
            observe = list(observe);
        }
    }

    public record Resource(
            String id,
            String title,
            String author,
            String url,
            String language,
            String format,
            String difficulty,
            List<String> topics,
            List<String> prerequisites,
            String why,
            String section,
            String access,
            String priority,
            Verification verification,
            Translation translation) {
        public Resource(String id, String title, String author, String url, String language, String format,
                String difficulty, List<String> topics, List<String> prerequisites, String why, String section,
                String access, String priority, Verification verification) {
            this(id, title, author, url, language, format, difficulty, topics, prerequisites, why, section, access,
                    priority, verification, null);
        }

        public Resource {
            topics = list(topics);
            prerequisites = list(prerequisites);
        }
    }

    /** status "verified" exige checkedOn; "pending" nunca tem data inventada. */
    public record Verification(String status, String checkedOn, String note) {
    }

    /**
     * Curso completo como unidade (plataforma, acesso, certificado), ligado a etapas e tópicos.
     * Não substitui Resource: aulas e labs avulsos continuam na biblioteca e podem ser
     * apontados por units[].resource. Campos opcionais ficam null quando a página não informa.
     */
    public record Course(
            String id,
            String title,
            String institution,
            String platform,
            String url,
            List<String> altUrls,
            String term,
            String language,
            List<String> otherLanguages,
            List<String> formats,
            String access,
            String certificate,
            String effort,
            String prerequisitesNote,
            List<String> prerequisites,
            List<String> stages,
            List<String> topics,
            List<CourseUnit> units,
            String why,
            String caveat,
            Verification verification,
            Translation translation) {
        public Course(String id, String title, String institution, String platform, String url, List<String> altUrls,
                String term, String language, List<String> otherLanguages, List<String> formats, String access,
                String certificate, String effort, String prerequisitesNote, List<String> prerequisites,
                List<String> stages, List<String> topics, List<CourseUnit> units, String why, String caveat,
                Verification verification) {
            this(id, title, institution, platform, url, altUrls, term, language, otherLanguages, formats, access,
                    certificate, effort, prerequisitesNote, prerequisites, stages, topics, units, why, caveat,
                    verification, null);
        }

        public Course {
            altUrls = list(altUrls);
            otherLanguages = list(otherLanguages);
            formats = list(formats);
            prerequisites = list(prerequisites);
            stages = list(stages);
            topics = list(topics);
            units = list(units);
        }
    }

    /** Aula, lab ou semana do curso mapeada para tópicos; resource aponta para a biblioteca, se houver. */
    public record CourseUnit(String title, String url, List<String> topics, String resource) {
        public CourseUnit {
            topics = list(topics);
        }
    }

    public record Project(
            String id,
            String title,
            String status,
            Boolean cumulative,
            List<String> topics,
            String question,
            List<String> prerequisites,
            String minimalVersion,
            List<String> extensions,
            List<String> constraints,
            List<Milestone> milestones,
            List<String> edgeCases,
            List<String> failureExperiments,
            List<String> tools,
            List<String> acceptanceCriteria,
            List<String> evidence,
            List<String> reviewQuestions,
            Practice practice,
            String track,
            Translation translation) {
        public Project(String id, String title, String status, Boolean cumulative, List<String> topics,
                String question, List<String> prerequisites, String minimalVersion, List<String> extensions,
                List<String> constraints, List<Milestone> milestones, List<String> edgeCases,
                List<String> failureExperiments, List<String> tools, List<String> acceptanceCriteria,
                List<String> evidence, List<String> reviewQuestions, Practice practice, String track) {
            this(id, title, status, cumulative, topics, question, prerequisites, minimalVersion, extensions,
                    constraints, milestones, edgeCases, failureExperiments, tools, acceptanceCriteria, evidence,
                    reviewQuestions, practice, track, null);
        }

        public Project {
            cumulative = Boolean.TRUE.equals(cumulative);
            track = track == null ? "lab" : track;
            topics = list(topics);
            prerequisites = list(prerequisites);
            extensions = list(extensions);
            constraints = list(constraints);
            milestones = list(milestones);
            edgeCases = list(edgeCases);
            failureExperiments = list(failureExperiments);
            tools = list(tools);
            acceptanceCriteria = list(acceptanceCriteria);
            evidence = list(evidence);
            reviewQuestions = list(reviewQuestions);
        }
    }

    public record Milestone(String id, String title, String description, Integer minutes) {
    }

    /**
     * Prática deliberada antes de construir do zero (método defendido pelo Akita):
     * redigitar uma implementação de referência real, anotar, quebrar, modificar e
     * reescrever de memória.
     */
    public record Practice(String guidance, List<PracticeReference> references) {
        public Practice {
            references = list(references);
        }
    }

    public record PracticeReference(String title, String author, String url, String language, String license) {
    }

    /**
     * Um mecanismo comparado entre C, Java, JavaScript, TypeScript e Python (content/languages/concepts).
     * languages tem exatamente as cinco chaves, na ordem do arquivo. O progresso continua no tópico
     * ligado (topics); o conceito não tem estado próprio no banco.
     */
    public record LanguageConcept(
            String id,
            String title,
            String mechanism,
            List<String> topics,
            List<String> compareQuestions,
            Map<String, ConceptLanguage> languages,
            Translation translation) {
        public LanguageConcept(String id, String title, String mechanism, List<String> topics,
                List<String> compareQuestions, Map<String, ConceptLanguage> languages) {
            this(id, title, mechanism, topics, compareQuestions, languages, null);
        }

        public LanguageConcept {
            topics = list(topics);
            compareQuestions = list(compareQuestions);
            languages = languages == null ? Map.of() : Collections.unmodifiableMap(new LinkedHashMap<>(languages));
        }
    }

    /**
     * O conceito numa linguagem: os cinco campos (example relativo a content/languages/, run
     * executado no diretório do exemplo, expectedOutput = stdout exato) ou só notApplicable.
     */
    public record ConceptLanguage(String semantics, String pitfall, String example, String run, String expectedOutput,
            String notApplicable) {
    }

    /** Trilha de uma linguagem: conceitos na ordem sugerida de estudo. */
    public record LanguageTrack(String id, String title, String toolchain, List<String> concepts,
            Translation translation) {
        public LanguageTrack(String id, String title, String toolchain, List<String> concepts) {
            this(id, title, toolchain, concepts, null);
        }

        public LanguageTrack {
            concepts = list(concepts);
        }
    }

    /** Tudo de content/languages/: trilhas, conceitos e o código de cada exemplo (caminho → conteúdo). */
    public record Languages(List<LanguageTrack> tracks, List<LanguageConcept> concepts, Map<String, String> sources) {
        public static final Languages EMPTY = new Languages(List.of(), List.of(), Map.of());

        public Languages {
            tracks = list(tracks);
            concepts = list(concepts);
            sources = sources == null ? Map.of() : Map.copyOf(sources);
        }
    }

    public record Policies(
            List<LoopStep> learningLoop,
            List<AiPhase> aiPolicy,
            List<WeeklyMode> weeklyModes,
            List<SessionStep> sessionTemplate,
            List<SessionRole> sessionRoles,
            List<AssessmentLevel> selfAssessmentLevels,
            List<String> recordKinds,
            PracticeMethod practiceMethod) {
    }

    public record PracticeMethod(String title, String summary, List<LoopStep> steps, List<Source> sources,
            List<String> caveats) {
        public PracticeMethod {
            steps = list(steps);
            sources = list(sources);
            caveats = list(caveats);
        }
    }

    /** Fonte citada literalmente (url verificada; quote curta e exata). */
    public record Source(String title, String url, String quote) {
    }

    public record LoopStep(String id, String title, String description) {
    }

    public record AiPhase(String id, String title, List<String> allowed, List<String> expectations) {
        public AiPhase {
            allowed = list(allowed);
            expectations = list(expectations);
        }
    }

    public record WeeklyMode(String id, String title, String time, String description, boolean completesMilestones) {
    }

    public record SessionStep(String title, int minutes, String description) {
    }

    public record SessionRole(String id, String title, String description) {
    }

    public record AssessmentLevel(int level, String title, String description) {
    }
}
