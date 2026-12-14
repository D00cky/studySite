import br.dev.studysite.curriculum.Curriculum;
import br.dev.studysite.curriculum.CurriculumLoader;
import br.dev.studysite.curriculum.Model;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collection;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Function;
import tools.jackson.databind.json.JsonMapper;

/**
 * Gera src/mocks/curriculum.json para o modo mock do frontend a partir do conteúdo real.
 *
 * Usa o próprio CurriculumLoader do backend (mesma leitura, mesma validação, mesmos records e
 * a mesma inclusão non_null do application.yaml), então o JSON tem exatamente a forma que a
 * API serializa. A montagem das respostas (TopicPage, resumos) fica em curriculum.ts.
 *
 * Regerar depois de mudar content/ (com backend/target/classes compilado: ./mvnw compile):
 *   npm run mock:curriculum
 */
public class GenerateCurriculum {

    public static void main(String[] args) throws Exception {
        Path contentDir = Path.of(args[0]).toAbsolutePath().normalize();
        Path out = Path.of(args[1]);
        Curriculum c = CurriculumLoader.load(contentDir);

        Map<String, Object> dump = new LinkedHashMap<>();
        dump.put("areas", c.areas());
        dump.put("stages", c.stages());
        dump.put("topics", c.topics());
        dump.put("resources", c.resources());
        dump.put("projects", c.projects());
        dump.put("courses", c.courses());
        dump.put("policies", c.policies());
        // Conceitos de linguagem com o código de cada exemplo (caminho relativo a content/languages/).
        dump.put("languageTracks", c.languageTracks());
        dump.put("concepts", c.concepts());
        Map<String, String> sources = new LinkedHashMap<>();
        c.concepts().forEach(concept -> concept.languages().values().forEach(l ->
                c.exampleSource(l.example()).ifPresent(src -> sources.put(l.example(), src))));
        dump.put("exampleSources", sources);
        // Overlay en já mesclado pelo backend (mesmo merge, mesmo translation com fallback). Só as
        // entidades que têm overlay: as demais o mock serve em pt-BR com status missing, como a API.
        Curriculum en = c.localized("en");
        Map<String, Object> english = new LinkedHashMap<>();
        english.put("areas", translated(en.areas(), Model.Area::translation));
        english.put("stages", translated(en.stages(), Model.Stage::translation));
        english.put("topics", translated(en.topics(), Model.Topic::translation));
        english.put("resources", translated(en.resources(), Model.Resource::translation));
        english.put("projects", translated(en.projects(), Model.Project::translation));
        english.put("courses", translated(en.courses(), Model.Course::translation));
        english.put("languageTracks", translated(en.languageTracks(), Model.LanguageTrack::translation));
        english.put("concepts", translated(en.concepts(), Model.LanguageConcept::translation));
        dump.put("en", english);

        JsonMapper json = JsonMapper.builder()
                .changeDefaultPropertyInclusion(v -> v.withValueInclusion(JsonInclude.Include.NON_NULL))
                .build();
        Files.writeString(out, json.writeValueAsString(dump) + "\n");
        System.out.println("Gerado " + out + " (" + Files.size(out) / 1024 + " KiB)");
    }

    /** Só os itens com tradução (draft ou reviewed); missing fica de fora para não duplicar o pt-BR. */
    private static <T> List<T> translated(Collection<T> items, Function<T, Model.Translation> translation) {
        return items.stream().filter(i -> !"missing".equals(translation.apply(i).status())).toList();
    }
}
