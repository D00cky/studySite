package br.dev.studysite.curriculum;

import static org.assertj.core.api.Assertions.assertThat;

import br.dev.studysite.curriculum.Model.Area;
import br.dev.studysite.curriculum.Model.Course;
import br.dev.studysite.curriculum.Model.CourseUnit;
import br.dev.studysite.curriculum.Model.Policies;
import br.dev.studysite.curriculum.Model.Project;
import br.dev.studysite.curriculum.Model.Resource;
import br.dev.studysite.curriculum.Model.Stage;
import br.dev.studysite.curriculum.Model.Topic;
import br.dev.studysite.curriculum.Model.Verification;
import java.util.List;
import org.junit.jupiter.api.Test;

class CurriculumValidatorTest {

    static final Policies NO_POLICIES = new Policies(List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), null);

    /** Áreas fixas das fixtures; stage(id) cai em cs. */
    static final List<Area> AREAS = List.of(new Area("cs", "Ciência da Computação", "Fundamentos."),
            new Area("se", "Engenharia de Software", "Prática."), new Area("cyber", "Cibersegurança", "Defesa e ataque."));

    static Stage stage(String id) {
        return stage(id, "core", "cs", null, List.of());
    }

    static Stage stage(String id, String kind, String area, String team, List<String> dependsOn) {
        return new Stage(id, 1, kind, "Etapa", "Resumo", "planned", area, team, dependsOn, List.of(), List.of());
    }

    static List<String> validate(List<Stage> stages, List<Topic> topics, List<Resource> resources,
            List<Project> projects, Policies policies) {
        return validate(stages, topics, resources, projects, policies, List.of());
    }

    static List<String> validate(List<Stage> stages, List<Topic> topics, List<Resource> resources,
            List<Project> projects, Policies policies, List<Course> courses) {
        return CurriculumValidator.validate(AREAS, stages, topics, resources, projects, policies, courses);
    }

    static Topic planned(String id, String stage, List<String> prereqs) {
        return new Topic(id, stage, "Título", "planned", "Objetivo", "Importância", prereqs, List.of(), List.of(),
                null, List.of(), null, null, null, List.of(), List.of(), List.of(), null, List.of(), List.of());
    }

    static Topic planned(String id, List<String> prereqs) {
        return new Topic(id, "s1", "Título", "planned", "Objetivo", "Importância", prereqs, List.of(), List.of(),
                null, List.of(), null, null, null, List.of(), List.of(), List.of(), null, List.of(), List.of());
    }

    static Resource resource(Verification v) {
        return new Resource("r1", "T", "A", "https://example.org", "en", "article", "intro", List.of("a"),
                List.of(), "Por quê", null, "free", "core", v);
    }

    @Test
    void detectsPrerequisiteCycle() {
        List<String> errors = validate(List.of(stage("s1")),
                List.of(planned("a", List.of("b")), planned("b", List.of("a"))), List.of(), List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("ciclo"));
    }

    @Test
    void detectsUnknownReferences() {
        List<String> errors = validate(List.of(stage("s1")),
                List.of(planned("a", List.of("nao-existe"))), List.of(), List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("nao-existe"));
    }

    @Test
    void rejectsInventedVerificationDates() {
        List<String> errors = validate(List.of(stage("s1")), List.of(planned("a", List.of())),
                List.of(resource(new Verification("pending", "2026-01-01", null))), List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("pending") && e.contains("checkedOn"));
    }

    @Test
    void verifiedResourceNeedsADate() {
        List<String> errors = validate(List.of(stage("s1")), List.of(planned("a", List.of())),
                List.of(resource(new Verification("verified", null, null))), List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("AAAA-MM-DD"));
    }

    @Test
    void topicVideosMustPointToVideoResources() {
        Resource article = resource(new Verification("verified", "2026-10-18", null));
        Topic withVideo = new Topic("a", "s1", "T", "planned", "Obj", "Por quê", List.of(), List.of(), List.of(),
                null, List.of(), new Model.TopicResources(null, List.of(), List.of("r1", "nao-existe")), null, null,
                List.of(), List.of(), List.of(), null, List.of(), List.of());
        List<String> errors = validate(List.of(stage("s1")), List.of(withVideo), List.of(article),
                List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("r1") && e.contains("video"))
                .anyMatch(e -> e.contains("nao-existe"));
    }

    @Test
    void deepDiveIsValidated() {
        Resource article = resource(new Verification("verified", "2026-10-18", null));
        Topic topic = new Topic("a", "s1", "T", "planned", "Obj", "Por quê", List.of(), List.of(), List.of(),
                null, List.of(), null, null, null, List.of(), List.of(), List.of(), null,
                List.of(new Model.DeepDivePoint("Kahan summation", "Quando somar milhões de floats.", "nao-existe"),
                        new Model.DeepDivePoint("", "sem título", "r1")), List.of());
        List<String> errors = validate(List.of(stage("s1")), List.of(topic), List.of(article),
                List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("deepDive") && e.contains("nao-existe"))
                .anyMatch(e -> e.contains("deepDive") && e.contains("title"));
    }

    @Test
    void kitItemsNeedTermAndUse() {
        Topic topic = new Topic("a", "s1", "T", "planned", "Obj", "Por quê", List.of(), List.of(), List.of(),
                null, List.of(), null, null, null, List.of(), List.of(), List.of(), null, List.of(),
                List.of(new Model.KitItem("git add", "prepara mudanças"), new Model.KitItem("", "sem termo")));
        List<String> errors = validate(List.of(stage("s1")), List.of(topic), List.of(), List.of(),
                NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("kit") && e.contains("term"))
                .anyMatch(e -> e.contains("kit") && e.contains("3"));
    }

    @Test
    void projectTrackMustBeKnown() {
        Project p = new Project("p1", "P", "planned", false, List.of("a"), "Q?", List.of(), null, List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), null, "moon");
        List<String> errors = validate(List.of(stage("s1")), List.of(planned("a", List.of())),
                List.of(), List.of(p), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("track") && e.contains("moon"));
    }

    @Test
    void authoredProjectNeedsPracticeReference() {
        Project p = new Project("p1", "P", "authored", false, List.of("a"), "Q?", List.of(), "Min", List.of("e"),
                List.of("c"), List.of(new Model.Milestone("m1", "M", "d", 25)), List.of("x"), List.of("f"), List.of("t"),
                List.of("ac"), List.of("ev"), List.of("rq"),
                new Model.Practice("guia", List.of(new Model.PracticeReference("Ref", "Autor", "http://inseguro", "C", null))), null);
        List<String> errors = validate(List.of(stage("s1")), List.of(planned("a", List.of())),
                List.of(), List.of(p), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("practice") && e.contains("https"));
    }

    @Test
    void authoredTopicNeedsFullPage() {
        Topic incomplete = new Topic("a", "s1", "T", "authored", "Obj", "Por quê", List.of(), List.of(), List.of(),
                null, List.of(), null, null, null, List.of(), List.of(), List.of(), null, List.of(), List.of());
        List<String> errors = validate(List.of(stage("s1")), List.of(incomplete), List.of(),
                List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("explanation"))
                .anyMatch(e -> e.contains("exercise"))
                .anyMatch(e -> e.contains("completionCriteria"));
    }

    // --- cursos completos -----------------------------------------------------------

    static final Verification VERIFIED = new Verification("verified", "2026-12-13", null);

    /** Curso válido ligado à etapa s1 e ao tópico a; cada teste quebra uma regra só. */
    static Course course(String id, String access, List<String> stages, List<String> topics, List<CourseUnit> units,
            String caveat, Verification verification) {
        return new Course(id, "Curso", "Instituição", "course-site", "https://example.org/curso", List.of(), null, "en",
                List.of(), List.of("video"), access, null, null, null, List.of(), stages, topics, units, "Por quê",
                caveat, verification);
    }

    static Course course(String id) {
        return course(id, "open", List.of("s1"), List.of("a"), List.of(), null, VERIFIED);
    }

    static List<String> validateCourses(List<Stage> stages, List<Resource> resources, Course... courses) {
        return validate(stages, List.of(planned("a", List.of())), resources, List.of(), NO_POLICIES,
                List.of(courses));
    }

    @Test
    void validCourseHasNoErrors() {
        // NO_POLICIES já gera erros de políticas; aqui só interessam os de curso.
        assertThat(validateCourses(List.of(stage("s1")), List.of(), course("c1"))).noneMatch(e -> e.startsWith("curso"));
    }

    @Test
    void courseReferencesMustExist() {
        Course c = new Course("c1", "Curso", "Inst", "course-site", "https://example.org/curso", List.of(), null, "en",
                List.of(), List.of(), "open", null, null, null, List.of("pre-inexistente"),
                List.of("s1", "etapa-inexistente"), List.of("a", "topico-inexistente"),
                List.of(new CourseUnit("Aula 1", null, List.of("a"), "recurso-inexistente")), "Por quê", null, VERIFIED);
        assertThat(validateCourses(List.of(stage("s1")), List.of(), c))
                .anyMatch(e -> e.contains("curso c1") && e.contains("etapa-inexistente"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("topico-inexistente"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("pre-inexistente"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("recurso-inexistente"));
    }

    @Test
    void courseTopicsMustBelongToTheListedStages() {
        // a pertence a s1, mas o curso só declara s2.
        Course c = course("c1", "open", List.of("s2"), List.of("a"), List.of(), null, VERIFIED);
        assertThat(validateCourses(List.of(stage("s1"), stage("s2")), List.of(), c))
                .anyMatch(e -> e.contains("curso c1") && e.contains("'a'") && e.contains("s1"));
    }

    @Test
    void courseMustLinkAtLeastOneStage() {
        // Sem etapa, o curso não aparece em nenhum filtro do catálogo.
        Course c = course("c1", "open", List.of(), List.of(), List.of(), null, VERIFIED);
        assertThat(validateCourses(List.of(stage("s1")), List.of(), c))
                .anyMatch(e -> e.contains("curso c1") && e.contains("stages"));
    }

    @Test
    void courseUnitTopicsMustBeCourseTopics() {
        Course c = course("c1", "open", List.of("s1"), List.of(), List.of(new CourseUnit("Aula 1", null, List.of("a"), null)),
                null, VERIFIED);
        assertThat(validateCourses(List.of(stage("s1")), List.of(), c))
                .anyMatch(e -> e.contains("curso c1") && e.contains("units") && e.contains("'a'"));
    }

    @Test
    void courseIdsAreUniqueAndDoNotCollideWithResourcesOrProjects() {
        Resource r1 = resource(VERIFIED);
        Project p1 = new Project("p1", "P", "planned", false, List.of("a"), "Q?", List.of(), "Min", List.of(),
                List.of(), List.of(new Model.Milestone("m1", "M", null, null)), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), null, null);
        List<String> errors = validate(List.of(stage("s1")), List.of(planned("a", List.of())),
                List.of(r1), List.of(p1), NO_POLICIES, List.of(course("c1"), course("c1"), course("r1"), course("p1"),
                        course("Nao_Kebab")));
        assertThat(errors).anyMatch(e -> e.equals("curso duplicado: c1"))
                .anyMatch(e -> e.contains("curso r1") && e.contains("recurso"))
                .anyMatch(e -> e.contains("curso p1") && e.contains("projeto"))
                .anyMatch(e -> e.contains("Nao_Kebab"));
    }

    @Test
    void verifiedCourseNeedsADate() {
        Course c = course("c1", "open", List.of("s1"), List.of("a"), List.of(), null, new Verification("verified", null, null));
        assertThat(validateCourses(List.of(stage("s1")), List.of(), c))
                .anyMatch(e -> e.contains("curso c1") && e.contains("AAAA-MM-DD"));
    }

    @Test
    void pendingCourseCannotCarryADate() {
        Course c = course("c1", "open", List.of("s1"), List.of("a"), List.of(), null,
                new Verification("pending", "2026-12-13", null));
        assertThat(validateCourses(List.of(stage("s1")), List.of(), c))
                .anyMatch(e -> e.contains("curso c1") && e.contains("pending") && e.contains("checkedOn"));
    }

    @Test
    void courseWithoutVerificationIsRejected() {
        Course c = course("c1", "open", List.of("s1"), List.of("a"), List.of(), null, null);
        assertThat(validateCourses(List.of(stage("s1")), List.of(), c))
                .anyMatch(e -> e.contains("curso c1") && e.contains("verification"));
    }

    @Test
    void paidOrRestrictedCoursesNeverEnterTheCatalog() {
        // Exclusões ficam documentadas no relatório de levantamento, não no YAML.
        Course paid = course("pago", "paid", List.of("s1"), List.of("a"), List.of(), null, VERIFIED);
        Course restricted = course("restrito", "restricted", List.of("s1"), List.of("a"), List.of(), null,
                new Verification("pending", null, null));
        assertThat(validateCourses(List.of(stage("s1")), List.of(), paid, restricted))
                .anyMatch(e -> e.contains("curso pago") && e.contains("paid") && e.contains("catálogo"))
                .anyMatch(e -> e.contains("curso restrito") && e.contains("restricted") && e.contains("catálogo"));
    }

    @Test
    void courseAccessCertificateAndLanguageMustBeKnown() {
        Course c = new Course("c1", "Curso", "Inst", "course-site", "https://example.org/curso", List.of(), null, "fr",
                List.of(), List.of(), "gratis", "talvez", null, null, List.of(), List.of("s1"), List.of("a"), List.of(),
                "Por quê", null, VERIFIED);
        assertThat(validateCourses(List.of(stage("s1")), List.of(), c))
                .anyMatch(e -> e.contains("curso c1") && e.contains("access") && e.contains("gratis"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("certificate") && e.contains("talvez"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("language") && e.contains("fr"));
    }

    @Test
    void auditCourseNeedsCaveat() {
        // O que a auditoria inclui muda com frequência; o aviso explica o limite.
        Course c = course("c1", "audit", List.of("s1"), List.of("a"), List.of(), null, VERIFIED);
        assertThat(validateCourses(List.of(stage("s1")), List.of(), c))
                .anyMatch(e -> e.contains("curso c1") && e.contains("caveat"));
    }

    @Test
    void courseNeedsCoreFieldsAndHttpsUrls() {
        Course c = new Course("c1", null, " ", null, "http://example.org", List.of("ftp://outro"), null, "en",
                List.of(), List.of(), "open", null, null, null, List.of(), List.of("s1"), List.of("a"),
                List.of(new CourseUnit(null, "http://inseguro", List.of(), null)), null, null, VERIFIED);
        assertThat(validateCourses(List.of(stage("s1")), List.of(), c))
                .anyMatch(e -> e.contains("curso c1") && e.contains("title"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("institution"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("platform"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("why"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("url") && e.contains("https"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("altUrls") && e.contains("ftp://outro"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("units") && e.contains("http://inseguro"))
                .anyMatch(e -> e.contains("curso c1") && e.contains("units.title"));
    }

    // --- áreas e Red/Blue -------------------------------------------------------------

    @Test
    void stageAreaIsRequiredAndMustBeKnown() {
        List<String> errors = validate(List.of(stage("s1", "core", null, null, List.of()),
                stage("s2", "core", "biologia", null, List.of())),
                List.of(planned("a", "s1", List.of()), planned("b", "s2", List.of())), List.of(), List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("etapa s1") && e.contains("area"))
                .anyMatch(e -> e.contains("etapa s2") && e.contains("biologia"));
    }

    @Test
    void areasNeedKebabIdTitleAndDescription() {
        List<String> errors = CurriculumValidator.validate(List.of(new Area("cs", "CS", "Desc."),
                new Area("cs", "Dup", "Desc."), new Area("Sem_Kebab", " ", null)), List.of(stage("s1")),
                List.of(planned("a", List.of())), List.of(), List.of(), NO_POLICIES, List.of());
        assertThat(errors).anyMatch(e -> e.equals("área duplicado: cs"))
                .anyMatch(e -> e.contains("Sem_Kebab") && e.contains("kebab"))
                .anyMatch(e -> e.contains("área Sem_Kebab") && e.contains("title"))
                .anyMatch(e -> e.contains("área Sem_Kebab") && e.contains("description"));
    }

    @Test
    void teamOnlyOnCyberBranches() {
        List<String> errors = validate(List.of(
                stage("red-ok", "branch", "cyber", "red", List.of()),
                stage("core-red", "core", "cyber", "red", List.of()),
                stage("cs-blue", "branch", "cs", "blue", List.of()),
                stage("purple", "branch", "cyber", "purple", List.of())),
                List.of(planned("a", "red-ok", List.of()), planned("b", "core-red", List.of()),
                        planned("c", "cs-blue", List.of()), planned("d", "purple", List.of())),
                List.of(), List.of(), NO_POLICIES);
        assertThat(errors).noneMatch(e -> e.contains("etapa red-ok"))
                .anyMatch(e -> e.contains("etapa core-red") && e.contains("team"))
                .anyMatch(e -> e.contains("etapa cs-blue") && e.contains("team"))
                .anyMatch(e -> e.contains("etapa purple") && e.contains("purple"));
    }

    @Test
    void redAndBlueNeverDependOnEachOtherEvenTransitively() {
        // red -> ponte (core) -> blue: a dependência indireta também mistura os times.
        List<Stage> stages = List.of(
                stage("s14", "core", "cyber", null, List.of()),
                stage("blue", "branch", "cyber", "blue", List.of("s14")),
                stage("ponte", "core", "cyber", null, List.of("blue")),
                stage("red", "branch", "cyber", "red", List.of("s14", "ponte")),
                stage("red2", "branch", "cyber", "red", List.of("s14")));
        List<String> errors = validate(stages, List.of(planned("a", "s14", List.of()), planned("b", "blue", List.of()),
                planned("c", "ponte", List.of()), planned("d", "red", List.of()), planned("e", "red2", List.of())),
                List.of(), List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("etapa red") && e.contains("blue") && e.contains("dependsOn"))
                .noneMatch(e -> e.contains("etapa red2"))
                .noneMatch(e -> e.contains("etapa blue:"));
    }

    @Test
    void topicPrerequisitesNeverCrossRedAndBlue() {
        List<Stage> stages = List.of(stage("s14", "core", "cyber", null, List.of()),
                stage("red", "branch", "cyber", "red", List.of("s14")),
                stage("blue", "branch", "cyber", "blue", List.of("s14")));
        Topic base = planned("base", "s14", List.of());
        Topic logs = planned("logs", "blue", List.of("base"));
        Topic idor = planned("idor", "red", List.of("base", "logs"));
        // related é permitido entre os times.
        Topic triage = new Topic("triage", "blue", "T", "planned", "Obj", "Por quê", List.of("base"), List.of("idor"),
                List.of(), null, List.of(), null, null, null, List.of(), List.of(), List.of(), null, List.of(), List.of());
        List<String> errors = validate(stages, List.of(base, logs, idor, triage), List.of(), List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("tópico idor") && e.contains("logs") && e.contains("blue"))
                .noneMatch(e -> e.contains("tópico triage"))
                .noneMatch(e -> e.contains("tópico logs"));
    }

    @Test
    void topicPrerequisitesNeverCrossRedAndBlueThroughASharedTopic() {
        // idor (red) -> ponte (s14, sem time) -> logs (blue): indireto também mistura os times.
        List<Stage> stages = List.of(stage("s14", "core", "cyber", null, List.of()),
                stage("red", "branch", "cyber", "red", List.of("s14")),
                stage("blue", "branch", "cyber", "blue", List.of("s14")));
        Topic logs = planned("logs", "blue", List.of());
        Topic ponte = planned("ponte", "s14", List.of("logs"));
        Topic idor = planned("idor", "red", List.of("ponte"));
        List<String> errors = validate(stages, List.of(logs, ponte, idor), List.of(), List.of(), NO_POLICIES);
        assertThat(errors).anyMatch(e -> e.contains("tópico idor") && e.contains("logs") && e.contains("blue"))
                .noneMatch(e -> e.contains("tópico ponte"));
    }

    // --- seções nomeadas dentro de uma etapa ------------------------------------------------

    static Model.Section section(String id) {
        return new Model.Section(id, "Seção " + id, null);
    }

    static Stage withSections(String id, Model.Section... sections) {
        return new Stage(id, 1, "branch", "Etapa", "Resumo", "planned", "cyber", "red", List.of(), List.of(),
                List.of(), List.of(sections), null);
    }

    static Topic inSection(String id, String stage, String section) {
        return new Topic(id, stage, section, "Título", "planned", "Objetivo", "Importância", List.of(), List.of(),
                List.of(), null, List.of(), null, null, null, List.of(), List.of(), List.of(), null, List.of(),
                List.of(), null);
    }

    static List<String> validateSections(List<Stage> stages, Topic... topics) {
        return validate(stages, List.of(topics), List.of(), List.of(), NO_POLICIES);
    }

    @Test
    void stageSectionsWithEveryTopicAssignedInOrderHaveNoErrors() {
        Stage red = withSections("red", section("lab"), section("web"));
        assertThat(validateSections(List.of(red), inSection("a", "red", "lab"), inSection("b", "red", "web"),
                inSection("c", "red", "web"))).as("NO_POLICIES é inválida de propósito; o resto deve passar")
                .allMatch(e -> e.startsWith("políticas"));
        assertThat(stage("s1").sections()).as("sections ausente vira lista vazia").isEmpty();
    }

    @Test
    void sectionIdsAreKebabCaseUniqueAndTitled() {
        Stage red = withSections("red", section("lab"), section("lab"), section("Web_X"),
                new Model.Section("sem-titulo", " ", null));
        List<String> errors = validateSections(List.of(red), inSection("a", "red", "lab"),
                inSection("b", "red", "Web_X"), inSection("c", "red", "sem-titulo"));
        assertThat(errors).anyMatch(e -> e.contains("etapa red") && e.contains("duplicad") && e.contains("lab"))
                .anyMatch(e -> e.contains("etapa red") && e.contains("Web_X") && e.contains("kebab"))
                .anyMatch(e -> e.contains("etapa red") && e.contains("sem-titulo") && e.contains("title"));
    }

    @Test
    void stageWithSectionsRequiresAValidSectionOnEveryTopic() {
        Stage red = withSections("red", section("lab"));
        List<String> errors = validateSections(List.of(red), inSection("a", "red", "lab"),
                inSection("b", "red", null), inSection("c", "red", "nao-existe"));
        assertThat(errors).anyMatch(e -> e.contains("tópico b") && e.contains("section") && e.contains("red"))
                .anyMatch(e -> e.contains("tópico c") && e.contains("nao-existe"))
                .noneMatch(e -> e.contains("tópico a"));
    }

    @Test
    void topicCannotHaveASectionWhenItsStageDeclaresNone() {
        List<String> errors = validateSections(List.of(stage("s1")), inSection("a", "s1", "lab"));
        assertThat(errors).anyMatch(e -> e.contains("tópico a") && e.contains("lab") && e.contains("s1"));
    }

    @Test
    void everyDeclaredSectionNeedsATopic() {
        Stage red = withSections("red", section("lab"), section("vazia"));
        assertThat(validateSections(List.of(red), inSection("a", "red", "lab")))
                .anyMatch(e -> e.contains("etapa red") && e.contains("vazia") && e.contains("nenhum tópico"));
    }

    @Test
    void sectionTopicsAreContiguousAndFollowTheDeclaredOrder() {
        // A Trilha agrupa pela ordem dos tópicos: uma seção partida ou fora de ordem quebraria o grupo.
        Stage red = withSections("red", section("lab"), section("web"));
        assertThat(validateSections(List.of(red), inSection("a", "red", "lab"), inSection("b", "red", "web"),
                inSection("c", "red", "lab")))
                .anyMatch(e -> e.contains("etapa red") && e.contains("lab") && e.contains("contíguos"));
        assertThat(validateSections(List.of(red), inSection("a", "red", "web"), inSection("b", "red", "lab")))
                .anyMatch(e -> e.contains("etapa red") && e.contains("ordem"));
    }

    // --- overlay de tradução (content/i18n/en) -------------------------------------------

    static final Overlay.Review DRAFT = new Overlay.Review("draft", null, null);

    /** Tópico completo o bastante para os testes de overlay: kit 3, deepDive 2, 1 misconception, 2 steps, 1 check. */
    static Topic fullTopic() {
        return new Topic("a", "s1", "Título", "planned", "Objetivo", "Importância", List.of(), List.of(), List.of(),
                "Explicação", List.of(new Model.Misconception("Mito", "Correção")), null,
                new Model.Exercise("ex1", "Exercício", "Previsão", List.of("passo 1", "passo 2"), List.of("checa")),
                null, List.of(), List.of(), List.of(), null,
                List.of(new Model.DeepDivePoint("Fundo 1", "Por quê 1", "r1"), new Model.DeepDivePoint("Fundo 2", "Por quê 2", null)),
                List.of(new Model.KitItem("ls", "lista"), new Model.KitItem("cd", "muda"), new Model.KitItem("pwd", "mostra")));
    }

    static Project projectWithMilestones() {
        return new Project("p1", "Projeto", "planned", false, List.of("a"), "Pergunta?", List.of(), "Mínimo", List.of(),
                List.of(), List.of(new Model.Milestone("m1", "Marco 1", "d1", 25), new Model.Milestone("m2", "Marco 2", null, 30)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), null, null);
    }

    static Curriculum ptCurriculum() {
        return new Curriculum(AREAS, List.of(stage("s1")), List.of(fullTopic()), List.of(resource(VERIFIED)),
                List.of(projectWithMilestones()), NO_POLICIES, List.of());
    }

    static Overlay.TopicText topicText(String id, List<Overlay.KitText> kit, List<Overlay.DeepDiveText> deepDive,
            List<Overlay.MisconceptionText> misconceptions, Overlay.ExerciseText exercise, Overlay.Review review) {
        return new Overlay.TopicText(id, "Title", "Objective", "Why", "Explanation", misconceptions, exercise, null,
                null, null, null, null, deepDive, kit, review);
    }

    static List<Overlay.KitText> kit(int n) {
        return java.util.stream.IntStream.range(0, n).mapToObj(i -> new Overlay.KitText(null, "use " + i)).toList();
    }

    static List<String> validateOverlay(Overlay.Content en) {
        return CurriculumValidator.validateOverlay("en", ptCurriculum(), en);
    }

    static Overlay.Content topicsOnly(Overlay.TopicText... topics) {
        return new Overlay.Content(List.of(), List.of(), List.of(topics), List.of(), List.of(), List.of());
    }

    @Test
    void completeDraftOverlayHasNoErrors() {
        Overlay.TopicText t = topicText("a", kit(3), List.of(new Overlay.DeepDiveText("Deep 1", "Why 1"),
                new Overlay.DeepDiveText("Deep 2", "Why 2")), List.of(new Overlay.MisconceptionText("Myth", "Fix")),
                new Overlay.ExerciseText("Exercise", "Prediction", List.of("step 1", "step 2"), List.of("check")), DRAFT);
        assertThat(validateOverlay(topicsOnly(t))).isEmpty();
    }

    @Test
    void overlayIdsMustExistInTheOriginal() {
        Overlay.Content en = new Overlay.Content(List.of(new Overlay.AreaText("bio", "Bio", "Desc", DRAFT)),
                List.of(new Overlay.StageText("s9", "Stage", "Summary", DRAFT)),
                List.of(topicText("orfao", null, null, null, null, DRAFT)),
                List.of(new Overlay.ResourceText("r9", "Why", DRAFT)), List.of(), List.of());
        assertThat(validateOverlay(en)).anyMatch(e -> e.contains("área bio") && e.contains("órfão"))
                .anyMatch(e -> e.contains("etapa s9") && e.contains("órfão"))
                .anyMatch(e -> e.contains("tópico orfao") && e.contains("órfão"))
                .anyMatch(e -> e.contains("recurso r9") && e.contains("órfão"));
    }

    @Test
    void overlayListsKeepTheOriginalCounts() {
        Overlay.TopicText t = topicText("a", kit(4), List.of(new Overlay.DeepDiveText("Só um", "Why")),
                List.of(new Overlay.MisconceptionText("A", "B"), new Overlay.MisconceptionText("C", "D")),
                new Overlay.ExerciseText("Exercise", "Prediction", List.of("step 1"), List.of("c1", "c2")), DRAFT);
        assertThat(validateOverlay(topicsOnly(t)))
                .anyMatch(e -> e.contains("tópico a") && e.contains("kit") && e.contains("4") && e.contains("3"))
                .anyMatch(e -> e.contains("tópico a") && e.contains("deepDive"))
                .anyMatch(e -> e.contains("tópico a") && e.contains("misconceptions"))
                .anyMatch(e -> e.contains("tópico a") && e.contains("exercise.steps"))
                .anyMatch(e -> e.contains("tópico a") && e.contains("exercise.checks"));
    }

    @Test
    void overlayMilestonesMustHaveTheSameIds() {
        Overlay.ProjectText p = new Overlay.ProjectText("p1", "Project", null, null, null, null,
                List.of(new Overlay.MilestoneText("m1", "Milestone 1", null), new Overlay.MilestoneText("m3", "Outro", null)),
                null, null, null, null, null, null, null, DRAFT);
        assertThat(validateOverlay(new Overlay.Content(List.of(), List.of(), List.of(), List.of(), List.of(p), List.of())))
                .anyMatch(e -> e.contains("projeto p1") && e.contains("milestones") && e.contains("m3"));
    }

    @Test
    void reviewNeedsReviewerAndDateAndDraftHasNoDate() {
        Overlay.Content en = new Overlay.Content(List.of(),
                List.of(new Overlay.StageText("s1", "Stage", "Summary", new Overlay.Review("reviewed", null, "ontem"))),
                List.of(topicText("a", null, null, null, null, new Overlay.Review("draft", null, "2026-12-13"))),
                List.of(new Overlay.ResourceText("r1", "Why", null)), List.of(), List.of());
        assertThat(validateOverlay(en))
                .anyMatch(e -> e.contains("etapa s1") && e.contains("reviewedBy"))
                .anyMatch(e -> e.contains("etapa s1") && e.contains("reviewedOn"))
                .anyMatch(e -> e.contains("tópico a") && e.contains("draft") && e.contains("reviewedOn"))
                .anyMatch(e -> e.contains("recurso r1") && e.contains("review"));
    }

    @Test
    void reviewStatusMustBeDraftOrReviewed() {
        // Um status fora da lista (typo, "approved") esconderia o selo de rascunho na UI.
        Overlay.Content en = new Overlay.Content(List.of(),
                List.of(new Overlay.StageText("s1", "Stage", "Summary", new Overlay.Review("approved", "Mentora", "2026-12-13"))),
                List.of(topicText("a", null, null, null, null, new Overlay.Review("Draft", null, null))),
                List.of(), List.of(), List.of());
        assertThat(validateOverlay(en))
                .anyMatch(e -> e.contains("etapa s1") && e.contains("review.status") && e.contains("approved"))
                .anyMatch(e -> e.contains("tópico a") && e.contains("review.status") && e.contains("Draft"));
    }

    @Test
    void reviewedTranslationMustBeComplete() {
        // Revisado por humano = nada cai no original; draft pode ser parcial.
        Overlay.TopicText partial = topicText("a", null, null, null, null,
                new Overlay.Review("reviewed", "Mentora", "2026-12-13"));
        assertThat(validateOverlay(topicsOnly(partial)))
                .anyMatch(e -> e.contains("tópico a") && e.contains("reviewed") && e.contains("kit"));
        assertThat(validateOverlay(topicsOnly(topicText("a", null, null, null, null, DRAFT)))).isEmpty();
    }

    @Test
    void overlayCannotTranslateAFieldTheOriginalLacks() {
        Overlay.ProjectText p = new Overlay.ProjectText("p1", null, null, null, null, null, null, null, null, null,
                null, null, null, new Overlay.PracticeText("Guidance"), DRAFT);
        assertThat(validateOverlay(new Overlay.Content(List.of(), List.of(), List.of(), List.of(), List.of(p), List.of())))
                .anyMatch(e -> e.contains("projeto p1") && e.contains("practice") && e.contains("original"));
    }

    @Test
    void translationNeverComesFromTheSourceYaml() {
        Stage s = new Stage("s1", 1, "core", "Etapa", "Resumo", "planned", "cs", null, List.of(), List.of(), List.of(), List.of(),
                new Model.Translation("en", "reviewed", null));
        assertThat(validate(List.of(s), List.of(planned("a", List.of())), List.of(), List.of(), NO_POLICIES))
                .anyMatch(e -> e.contains("etapa s1") && e.contains("translation"));
    }

    // --- conceitos de linguagem (content/languages) ---------------------------------------

    static final List<String> FIVE = List.of("c", "java", "javascript", "typescript", "python");

    static Model.ConceptLanguage applicable(String concept, String lang) {
        return new Model.ConceptLanguage("Semântica", "Armadilha", "examples/" + concept + "/" + lang + "/main.x",
                "run main.x", "saida\n", null);
    }

    static java.util.Map<String, Model.ConceptLanguage> allFive(String concept) {
        java.util.Map<String, Model.ConceptLanguage> m = new java.util.LinkedHashMap<>();
        FIVE.forEach(l -> m.put(l, applicable(concept, l)));
        return m;
    }

    static Model.LanguageConcept concept(String id, List<String> topics, List<String> questions,
            java.util.Map<String, Model.ConceptLanguage> languages) {
        return new Model.LanguageConcept(id, "Conceito", "Mecanismo", topics, questions, languages);
    }

    static java.util.Set<String> examplesOf(String concept) {
        return new java.util.HashSet<>(FIVE.stream().map(l -> "examples/" + concept + "/" + l + "/main.x").toList());
    }

    static List<String> validateLanguages(List<Model.LanguageTrack> tracks, List<Model.LanguageConcept> concepts,
            java.util.Set<String> examples) {
        return CurriculumValidator.validateLanguages(tracks, concepts, java.util.Set.of("a", "b"), examples);
    }

    static final List<String> QUESTIONS = List.of("Pergunta 1?", "Pergunta 2?");

    @Test
    void validLanguageConceptHasNoErrors() {
        Model.LanguageConcept c = concept("valores", List.of("a"), QUESTIONS, allFive("valores"));
        List<Model.LanguageTrack> tracks = FIVE.stream()
                .map(l -> new Model.LanguageTrack(l, l.toUpperCase(), "toolchain", List.of("valores"))).toList();
        assertThat(validateLanguages(tracks, List.of(c), examplesOf("valores"))).isEmpty();
    }

    @Test
    void conceptNeedsExistingTopicsAndTwoToFourQuestions() {
        Model.LanguageConcept noTopics = concept("sem-topico", List.of(), QUESTIONS, allFive("sem-topico"));
        Model.LanguageConcept unknown = concept("topico-ruim", List.of("a", "nao-existe"), List.of("Só uma?"),
                allFive("topico-ruim"));
        Model.LanguageConcept tooMany = new Model.LanguageConcept("muitas", " ", null, List.of("b"),
                List.of("1?", "2?", "3?", "4?", "5?"), allFive("muitas"));
        java.util.Set<String> examples = new java.util.HashSet<>(examplesOf("sem-topico"));
        examples.addAll(examplesOf("topico-ruim"));
        examples.addAll(examplesOf("muitas"));
        assertThat(validateLanguages(List.of(), List.of(noTopics, unknown, tooMany, noTopics), examples))
                .anyMatch(e -> e.contains("conceito sem-topico") && e.contains("topics"))
                .anyMatch(e -> e.contains("conceito topico-ruim") && e.contains("nao-existe"))
                .anyMatch(e -> e.contains("conceito topico-ruim") && e.contains("compareQuestions"))
                .anyMatch(e -> e.contains("conceito muitas") && e.contains("compareQuestions"))
                .anyMatch(e -> e.contains("conceito muitas") && e.contains("title"))
                .anyMatch(e -> e.contains("conceito muitas") && e.contains("mechanism"))
                .anyMatch(e -> e.equals("conceito duplicado: sem-topico"));
    }

    @Test
    void conceptCoversExactlyTheFiveLanguages() {
        java.util.Map<String, Model.ConceptLanguage> langs = allFive("x");
        langs.remove("python");
        langs.put("rust", applicable("x", "rust"));
        assertThat(validateLanguages(List.of(), List.of(concept("x", List.of("a"), QUESTIONS, langs)), examplesOf("x")))
                .anyMatch(e -> e.contains("conceito x") && e.contains("python"))
                .anyMatch(e -> e.contains("conceito x") && e.contains("rust"));
    }

    @Test
    void eachLanguageIsEitherApplicableOrNotApplicable() {
        java.util.Map<String, Model.ConceptLanguage> langs = allFive("x");
        langs.put("c", new Model.ConceptLanguage("Sem", "Pit", "examples/x/c/main.x", "run", null, null));
        langs.put("java", new Model.ConceptLanguage(null, null, "examples/x/java/main.x", null, null, "Sem threads."));
        langs.put("javascript", new Model.ConceptLanguage(null, null, null, null, null, null));
        langs.put("python", new Model.ConceptLanguage(null, null, null, null, null, "Não se aplica: GIL."));
        assertThat(validateLanguages(List.of(), List.of(concept("x", List.of("a"), QUESTIONS, langs)), examplesOf("x")))
                .anyMatch(e -> e.contains("conceito x") && e.contains("c:") && e.contains("expectedOutput"))
                .anyMatch(e -> e.contains("conceito x") && e.contains("java:") && e.contains("notApplicable"))
                .anyMatch(e -> e.contains("conceito x") && e.contains("javascript:") && e.contains("notApplicable"))
                .noneMatch(e -> e.contains("python:"));
    }

    @Test
    void exampleFileMustExistInsideItsOwnFolder() {
        java.util.Map<String, Model.ConceptLanguage> langs = allFive("x");
        langs.put("c", new Model.ConceptLanguage("S", "P", "examples/x/c/sumiu.c", "run", "ok\n", null));
        langs.put("java", new Model.ConceptLanguage("S", "P", "examples/outro/java/main.x", "run", "ok\n", null));
        langs.put("python", new Model.ConceptLanguage("S", "P", "examples/x/python/../../../segredo", "run", "ok\n", null));
        java.util.Set<String> examples = new java.util.HashSet<>(examplesOf("x"));
        examples.add("examples/outro/java/main.x");
        examples.add("examples/x/python/../../../segredo");
        assertThat(validateLanguages(List.of(), List.of(concept("x", List.of("a"), QUESTIONS, langs)), examples))
                .anyMatch(e -> e.contains("conceito x") && e.contains("sumiu.c"))
                .anyMatch(e -> e.contains("conceito x") && e.contains("java:") && e.contains("examples/x/java/"))
                .anyMatch(e -> e.contains("conceito x") && e.contains("python:") && e.contains("examples/x/python/"));
    }

    @Test
    void expectedOutputEndsWithExactlyOneNewline() {
        java.util.Map<String, Model.ConceptLanguage> langs = allFive("x");
        langs.put("c", new Model.ConceptLanguage("S", "P", "examples/x/c/main.x", "run", "sem quebra", null));
        langs.put("java", new Model.ConceptLanguage("S", "P", "examples/x/java/main.x", "run", "duas\n\n", null));
        assertThat(validateLanguages(List.of(), List.of(concept("x", List.of("a"), QUESTIONS, langs)), examplesOf("x")))
                .anyMatch(e -> e.contains("conceito x") && e.contains("c:") && e.contains("quebra de linha"))
                .anyMatch(e -> e.contains("conceito x") && e.contains("java:") && e.contains("quebra de linha"));
    }

    @Test
    void tracksUseKnownLanguagesAndApplicableConcepts() {
        java.util.Map<String, Model.ConceptLanguage> langs = allFive("x");
        langs.put("c", new Model.ConceptLanguage(null, null, null, null, null, "C não tem isso."));
        Model.LanguageConcept x = concept("x", List.of("a"), QUESTIONS, langs);
        List<Model.LanguageTrack> tracks = List.of(
                new Model.LanguageTrack("c", "C", "cc", List.of("x")),
                new Model.LanguageTrack("rust", "Rust", "cargo", List.of()),
                new Model.LanguageTrack("java", "Java", null, List.of("x", "x", "nao-existe")),
                new Model.LanguageTrack("java", "Java", "jdk", List.of()));
        assertThat(validateLanguages(tracks, List.of(x), examplesOf("x")))
                .anyMatch(e -> e.contains("trilha c") && e.contains("'x'") && e.contains("notApplicable"))
                .anyMatch(e -> e.contains("rust"))
                .anyMatch(e -> e.contains("trilha java") && e.contains("toolchain"))
                .anyMatch(e -> e.contains("trilha java") && e.contains("repetido"))
                .anyMatch(e -> e.contains("trilha java") && e.contains("nao-existe"))
                .anyMatch(e -> e.equals("trilha duplicado: java"));
    }

    @Test
    void conceptOverlayFollowsTheSameRules() {
        Model.LanguageConcept x = concept("x", List.of("a"), QUESTIONS, allFive("x"));
        Curriculum pt = new Curriculum(AREAS, List.of(stage("s1")), List.of(fullTopic()), List.of(), List.of(),
                NO_POLICIES, List.of(), new Model.Languages(List.of(), List.of(x), java.util.Map.of()), null);
        Overlay.ConceptText ok = new Overlay.ConceptText("x", "Concept", null, List.of("Q1?", "Q2?"),
                java.util.Map.of("c", new Overlay.ConceptLanguageText("Semantics", null, null)), DRAFT);
        Overlay.ConceptText bad = new Overlay.ConceptText("x", "Concept", null, List.of("Só uma?"),
                java.util.Map.of("rust", new Overlay.ConceptLanguageText("S", null, null)), DRAFT);
        Overlay.ConceptText orphan = new Overlay.ConceptText("y", "Y", null, null, null, DRAFT);
        assertThat(CurriculumValidator.validateOverlay("en", pt, Overlay.Content.EMPTY.withLanguages(List.of(), List.of(ok))))
                .isEmpty();
        assertThat(CurriculumValidator.validateOverlay("en", pt,
                Overlay.Content.EMPTY.withLanguages(List.of(), List.of(bad, orphan))))
                .anyMatch(e -> e.contains("conceito x") && e.contains("compareQuestions"))
                .anyMatch(e -> e.contains("conceito x") && e.contains("rust") && e.contains("original"))
                .anyMatch(e -> e.contains("conceito y") && e.contains("órfão"));
    }
}
