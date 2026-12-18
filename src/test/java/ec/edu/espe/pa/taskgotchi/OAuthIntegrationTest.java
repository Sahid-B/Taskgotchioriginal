package ec.edu.espe.pa.taskgotchi;

import ec.edu.espe.pa.taskgotchi.entity.User;
import ec.edu.espe.pa.taskgotchi.repository.PetRepository;
import ec.edu.espe.pa.taskgotchi.repository.UserRepository;
import ec.edu.espe.pa.taskgotchi.security.oauth.OAuthAccountService;
import ec.edu.espe.pa.taskgotchi.security.oauth.OAuthLoginCodes;
import ec.edu.espe.pa.taskgotchi.security.oauth.OAuthLoginHandler;
import ec.edu.espe.pa.taskgotchi.security.oauth.OAuthProfile;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.URLDecoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

/** Acceso con Google y GitHub. Google tiene credenciales de prueba; GitHub queda sin configurar. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "taskgotchi.security.auth-rate-limit.max-attempts=50",
        "taskgotchi.oauth.google.client-id=google-test-id",
        "taskgotchi.oauth.google.client-secret=google-test-secret",
        "taskgotchi.oauth.github.client-id=",
        "taskgotchi.oauth.github.client-secret=",
        "taskgotchi.oauth.backend-url=http://localhost:8080",
        "taskgotchi.oauth.frontend-url=http://localhost:5173"})
@ActiveProfiles("h2")
class OAuthIntegrationTest {

    @LocalServerPort int port;
    @Autowired ObjectMapper json;
    @Autowired OAuthAccountService accounts;
    @Autowired OAuthLoginCodes codes;
    @Autowired OAuthLoginHandler handler;
    @Autowired UserRepository users;
    @Autowired PetRepository pets;
    final HttpClient client = HttpClient.newHttpClient();

    HttpResponse<String> call(String method, String path, Object body) throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void listsProvidersAndRedirectsToGoogle() throws Exception {
        JsonNode providers = json.readTree(call("GET", "/api/v1/auth/oauth/providers", null).body());
        assertEquals("google", providers.get(0).get("id").asString());
        assertThat(providers.get(0).get("enabled").asBoolean()).isTrue();
        assertEquals("http://localhost:8080/oauth2/authorization/google", providers.get(0).get("authorizationUrl").asString());
        assertThat(providers.get(1).get("enabled").asBoolean()).isFalse();

        var redirect = call("GET", "/oauth2/authorization/google", null);
        assertEquals(302, redirect.statusCode());
        String location = redirect.headers().firstValue("Location").orElseThrow();
        assertThat(location).startsWith("https://accounts.google.com/o/oauth2/v2/auth");
        Map<String, String> query = UriComponentsBuilder.fromUriString(location).build().getQueryParams().toSingleValueMap();
        assertEquals("google-test-id", query.get("client_id"));
        assertEquals("http://localhost:8080/login/oauth2/code/google", URLDecoder.decode(query.get("redirect_uri"), StandardCharsets.UTF_8));
        assertThat(URLDecoder.decode(query.get("scope"), StandardCharsets.UTF_8)).contains("openid", "email");

        // GitHub sin credenciales: no hay a dónde redirigir.
        assertNotEquals(302, call("GET", "/oauth2/authorization/github", null).statusCode());
    }

    @Test
    void createsTheAccountOnceAndLinksOnlyVerifiedEmails() {
        String id = String.valueOf(System.nanoTime());
        User first = accounts.signIn(new OAuthProfile("github", id, null, false, "Dev Ñandú"));
        User again = accounts.signIn(new OAuthProfile("github", id, null, false, "Dev Ñandú"));
        assertEquals(first.getId(), again.getId());
        assertThat(first.getUsername()).isEqualTo("DevNandu");
        assertThat(pets.findByUserId(first.getId())).isPresent();

        String email = "ana" + id + "@espe.edu.ec";
        User verified = accounts.signIn(new OAuthProfile("google", "g" + id, email, true, "Ana"));
        assertEquals(email, verified.getEmail());
        // Mismo correo verificado desde GitHub: es la misma persona.
        assertEquals(verified.getId(), accounts.signIn(new OAuthProfile("github", "x" + id, email, true, "ana")).getId());
        // Mismo correo sin verificar: no se une a la cuenta existente.
        assertNotEquals(verified.getId(), accounts.signIn(new OAuthProfile("github", "y" + id, email, false, "ana")).getId());
    }

    @Test
    void successRedirectsWithOneTimeCodeThatBecomesAJwt() throws Exception {
        String sub = "google-" + System.nanoTime();
        var principal = new DefaultOAuth2User(AuthorityUtils.NO_AUTHORITIES,
                Map.of("sub", sub, "email", sub + "@gmail.com", "email_verified", true, "given_name", "Lucía"), "sub");
        var request = new MockHttpServletRequest();
        request.getSession(true);
        var response = new MockHttpServletResponse();
        handler.onAuthenticationSuccess(request, response, new OAuth2AuthenticationToken(principal, principal.getAuthorities(), "google"));

        assertThat(response.getRedirectedUrl()).startsWith("http://localhost:5173/?oauth_code=");
        assertThat(request.getSession(false)).isNull();
        String code = UriComponentsBuilder.fromUriString(response.getRedirectedUrl()).build().getQueryParams().getFirst("oauth_code");

        var exchanged = call("POST", "/api/v1/auth/oauth/exchange", Map.of("code", code));
        assertEquals(200, exchanged.statusCode());
        JsonNode session = json.readTree(exchanged.body());
        assertEquals(sub + "@gmail.com", session.get("user").get("email").asString());
        assertThat(session.get("user").get("username").asString()).startsWith("Lucia");

        String token = session.get("token").asString();
        var me = client.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/users/me"))
                .header("Authorization", "Bearer " + token).build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(200, me.statusCode());

        assertEquals(401, call("POST", "/api/v1/auth/oauth/exchange", Map.of("code", code)).statusCode());
        assertEquals(401, call("POST", "/api/v1/auth/oauth/exchange", Map.of("code", "inventado")).statusCode());
    }

    @Test
    void failureRedirectsBackWithAMessage() throws Exception {
        var response = new MockHttpServletResponse();
        handler.onAuthenticationFailure(new MockHttpServletRequest(), response,
                new org.springframework.security.oauth2.core.OAuth2AuthenticationException("access_denied"));
        assertThat(response.getRedirectedUrl()).startsWith("http://localhost:5173/?oauth_error=");
    }
}
