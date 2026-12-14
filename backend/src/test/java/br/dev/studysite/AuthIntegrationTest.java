package br.dev.studysite;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class AuthIntegrationTest extends IntegrationTest {

    @Test
    void unauthenticatedRequestsGet401() {
        anonymous().get("/api/curriculum").expect(401);
        anonymous().get("/api/me/continue").expect(401);
    }

    @Test
    void healthIsPublic() {
        anonymous().get("/actuator/health").expect(200);
    }

    @Test
    void registerLoginLogout() {
        ApiClient ana = register("Ana");
        assertThat(ana.get("/api/auth/me").expect(200).text("displayName")).isEqualTo("Ana");

        ana.post("/api/auth/logout", null).expect(204);
        ana.get("/api/auth/me").expect(401);

        ApiClient again = anonymous();
        again.post("/api/auth/login", """
                {"email": "%s", "password": "senha-segura-123"}""".formatted(ana.email)).expect(200);
        again.get("/api/auth/me").expect(200);
    }

    @Test
    void wrongPasswordIsRejected() {
        ApiClient bia = register("Bia");
        anonymous().post("/api/auth/login", """
                {"email": "%s", "password": "errada-errada"}""".formatted(bia.email)).expect(401);
    }

    @Test
    void duplicateEmailIsRejected() {
        ApiClient caio = register("Caio");
        anonymous().post("/api/auth/register", """
                {"email": "%s", "displayName": "Outro", "password": "senha-segura-123"}""".formatted(caio.email))
                .expect(409);
    }

    @Test
    void shortPasswordIsRejected() {
        anonymous().post("/api/auth/register", """
                {"email": "curta@example.test", "displayName": "X", "password": "123"}""").expect(400);
    }

    @Test
    void postWithoutCsrfTokenIsForbidden() {
        ApiClient dani = register("Dani");
        dani.withoutCsrf().post("/api/notes", """
                {"title": "sem csrf"}""").expect(403);
    }

    @Test
    void repeatedFailuresAreRateLimited() {
        ApiClient eva = register("Eva");
        for (int i = 0; i < 10; i++) {
            anonymous().post("/api/auth/login", """
                    {"email": "%s", "password": "errada-errada"}""".formatted(eva.email)).expect(401);
        }
        anonymous().post("/api/auth/login", """
                {"email": "%s", "password": "senha-segura-123"}""".formatted(eva.email)).expect(429);
    }

    @Test
    void localePreferenceIsPersistedAcrossBrowsers() {
        ApiClient gil = register("Gil");
        assertThat(gil.get("/api/auth/me").expect(200).text("locale")).isEqualTo("pt-BR");

        assertThat(gil.patch("/api/auth/me", """
                {"locale": "en"}""").expect(200).text("locale")).isEqualTo("en");

        // Outro navegador, nova sessão: o locale vem do banco, não da sessão antiga.
        ApiClient other = gil.freshBrowser();
        assertThat(other.post("/api/auth/login", """
                {"email": "%s", "password": "senha-segura-123"}""".formatted(gil.email))
                .expect(200).text("locale")).isEqualTo("en");
        assertThat(other.get("/api/auth/me").expect(200).text("locale")).isEqualTo("en");

        // Atualizar só o nome não apaga o locale.
        other.patch("/api/auth/me", """
                {"displayName": "Gil B."}""").expect(200);
        assertThat(gil.get("/api/auth/me").expect(200).text("locale")).isEqualTo("en");

        gil.patch("/api/auth/me", """
                {"locale": "fr"}""").expect(400);
        gil.patch("/api/auth/me", """
                {"locale": "EN"}""").expect(400);
        assertThat(gil.get("/api/auth/me").expect(200).text("locale")).isEqualTo("en");
    }

    @Test
    void localeChosenAtRegistrationIsStored() {
        ApiClient hana = register("Hana", "en");
        assertThat(hana.get("/api/auth/me").expect(200).text("locale")).isEqualTo("en");

        // Sem o campo, o padrão continua pt-BR.
        ApiClient ivo = register("Ivo");
        assertThat(ivo.get("/api/auth/me").expect(200).text("locale")).isEqualTo("pt-BR");
    }

    @Test
    void invalidLocaleAtRegistrationIsRejected() {
        anonymous().post("/api/auth/register", """
                {"email": "jo-%s@example.test", "displayName": "Jo", "password": "senha-segura-123", "locale": "fr"}"""
                .formatted(UUID.randomUUID())).expect(400);
    }

    // --- Problem Details por idioma: locale salvo de quem está logado, Accept-Language de quem não está ---

    private ApiClient.Response wrongLogin(ApiClient client, String email) {
        return client.post("/api/auth/login", """
                {"email": "%s", "password": "errada-errada"}""".formatted(email)).expect(401);
    }

    @Test
    void failedLoginDetailFollowsAcceptLanguage() {
        ApiClient lia = register("Lia");
        assertThat(wrongLogin(anonymous().header("Accept-Language", "en"), lia.email).text("detail"))
                .isEqualTo("Incorrect email or password.");
        assertThat(wrongLogin(anonymous().header("Accept-Language", "en-US,en;q=0.9,pt;q=0.5"), lia.email).text("detail"))
                .isEqualTo("Incorrect email or password.");
        assertThat(wrongLogin(anonymous().header("Accept-Language", "pt-BR,en;q=0.5"), lia.email).text("detail"))
                .isEqualTo("E-mail ou senha incorretos.");
        // Sem cabeçalho ou com idioma não suportado: pt-BR.
        assertThat(wrongLogin(anonymous(), lia.email).text("detail")).isEqualTo("E-mail ou senha incorretos.");
        assertThat(wrongLogin(anonymous().header("Accept-Language", "fr-FR"), lia.email).text("detail"))
                .isEqualTo("E-mail ou senha incorretos.");
    }

    @Test
    void rateLimitDetailFollowsAcceptLanguage() {
        ApiClient max = register("Max");
        for (int i = 0; i < 10; i++) {
            wrongLogin(anonymous(), max.email);
        }
        assertThat(anonymous().header("Accept-Language", "en").post("/api/auth/login", """
                {"email": "%s", "password": "senha-segura-123"}""".formatted(max.email)).expect(429).text("detail"))
                .isEqualTo("Too many failed attempts. Wait a few minutes and try again.");
    }

    @Test
    void signedInUserGetsErrorsInTheirSavedLocaleOverTheHeader() {
        ApiClient nia = register("Nia", "en").header("Accept-Language", "pt-BR");
        assertThat(nia.get("/api/curriculum/topics/nao-existe").expect(404).text("detail")).isEqualTo("Topic not found.");
        assertThat(nia.get("/api/groups/" + UUID.randomUUID()).expect(404).text("detail")).isEqualTo("Group not found.");
        assertThat(nia.get("/api/me/continue?lang=fr").expect(400).text("detail"))
                .isEqualTo("Unsupported language: fr (use pt-BR or en)");

        ApiClient ugo = register("Ugo").header("Accept-Language", "en");
        assertThat(ugo.get("/api/curriculum/topics/nao-existe").expect(404).text("detail"))
                .as("locale salvo pt-BR vence o cabeçalho").isEqualTo("Tópico não encontrado.");
    }

    @Test
    void validationDetailFollowsTheLanguage() {
        String body = """
                {"email": "v-%s@example.test", "displayName": " ", "password": "senha-segura-123"}"""
                .formatted(UUID.randomUUID());
        assertThat(anonymous().header("Accept-Language", "en").post("/api/auth/register", body).expect(400)
                .text("detail")).isEqualTo("displayName: must not be blank");
        assertThat(anonymous().post("/api/auth/register", body).expect(400).text("detail"))
                .isEqualTo("displayName: não deve estar em branco");
    }
}
