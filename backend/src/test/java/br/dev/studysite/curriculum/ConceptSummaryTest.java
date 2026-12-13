package br.dev.studysite.curriculum;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/**
 * Resumo de conceito na lista de linguagens: além de availableIn, traz o motivo de cada
 * linguagem não aplicável, já no idioma da variante do currículo usada. (Sem DB nem Docker.)
 */
class ConceptSummaryTest {

    private static Model.ConceptLanguage applicable() {
        return new Model.ConceptLanguage("s", "p", "examples/x/c/main.c", "cc main.c", "ok\n", null);
    }

    private static Model.LanguageConcept concept(String javaReason, String jsReason) {
        // Ordem do mapa propositalmente diferente da ordem fixa (c, java, javascript, typescript, python).
        Map<String, Model.ConceptLanguage> languages = new LinkedHashMap<>();
        languages.put("python", applicable());
        languages.put("javascript", new Model.ConceptLanguage(null, null, null, null, null, jsReason));
        languages.put("c", applicable());
        languages.put("java", new Model.ConceptLanguage(null, null, null, null, null, javaReason));
        languages.put("typescript", applicable());
        return new Model.LanguageConcept("x", "X", "m", List.of("terminal-shell"), List.of("a?", "b?"), languages);
    }

    @Test
    void summaryCarriesTheReasonForEachLanguageThatDoesNotApply() {
        var summary = CurriculumController.ConceptSummary.of(concept("Java não tem ponteiros.", "Sem tipos estáticos."));

        assertThat(summary.availableIn()).containsExactly("c", "typescript", "python");
        assertThat(summary.notApplicable()).containsExactly(
                Map.entry("java", "Java não tem ponteiros."),
                Map.entry("javascript", "Sem tipos estáticos."));
    }

    @Test
    void summaryUsesTheTextOfTheLocalizedConcept() {
        // O controller monta o resumo a partir de curriculum.localized(lang): o motivo vem do overlay mesclado.
        var summary = CurriculumController.ConceptSummary.of(concept("Java has no pointers.", "No static types."));
        assertThat(summary.notApplicable()).containsEntry("java", "Java has no pointers.");
    }

    @Test
    void conceptThatAppliesEverywhereHasAnEmptyMap() {
        Map<String, Model.ConceptLanguage> all = new LinkedHashMap<>();
        for (String l : CurriculumValidator.CONCEPT_LANGUAGES) {
            all.put(l, applicable());
        }
        var summary = CurriculumController.ConceptSummary.of(
                new Model.LanguageConcept("y", "Y", "m", List.of(), List.of(), all));
        assertThat(summary.notApplicable()).isEmpty();
        assertThat(summary.availableIn()).containsExactlyElementsOf(CurriculumValidator.CONCEPT_LANGUAGES);
    }
}
