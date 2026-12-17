package ec.edu.espe.pa.taskgotchi;

import ec.edu.espe.pa.taskgotchi.reactive.ReactiveServer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.test.StepVerifier;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertEquals;

/** API reactiva (Netty + R2DBC + SSE) y endpoints asíncronos, con la aplicación completa en marcha. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "taskgotchi.security.auth-rate-limit.max-attempts=50"})
@ActiveProfiles("h2")
class ReactiveApiIntegrationTest {

    @LocalServerPort int port;
    @Autowired ReactiveServer reactiveServer;
    @Autowired ObjectMapper json;
    final HttpClient client = HttpClient.newHttpClient();

    HttpResponse<String> call(int port, String method, String path, Object body, String token) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
        if (token != null) request.header("Authorization", "Bearer " + token);
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    HttpResponse<String> main(String method, String path, Object body, String token) throws Exception {
        return call(port, method, path, body, token);
    }

    HttpResponse<String> reactive(String path, String token) throws Exception {
        return call(reactiveServer.port(), "GET", "/api/v1/reactive" + path, null, token);
    }

    String register(String prefix) throws Exception {
        String user = prefix + System.nanoTime();
        var response = main("POST", "/api/v1/auth/register", Map.of(
                "username", user, "email", user + "@espe.edu.ec", "password", "Sintetica_2026"), null);
        assertEquals(201, response.statusCode());
        return json.readTree(response.body()).get("token").asString();
    }

    long createTask(String token, String title) throws Exception {
        var response = main("POST", "/api/v1/tasks", Map.of("code", "R-" + System.nanoTime(), "title", title,
                "estimatedHours", 1, "priority", "HIGH", "difficulty", "EASY", "active", true), token);
        assertEquals(201, response.statusCode());
        return json.readTree(response.body()).get("id").asLong();
    }

    @Test
    void rejectsRequestsWithoutValidToken() throws Exception {
        var noToken = reactive("/tasks", null);
        assertEquals(401, noToken.statusCode());
        assertEquals(6, json.readTree(noToken.body()).size());
        assertThat(noToken.headers().firstValue("WWW-Authenticate")).hasValue("Bearer");
        assertEquals(401, reactive("/tasks", "eyJhbGciOiJIUzI1NiJ9.e30.firma-falsa").statusCode());
        assertEquals(401, reactive("/events", null).statusCode());
    }

    @Test
    void readsOwnTasksWithR2dbc() throws Exception {
        String alice = register("ralice");
        String bob = register("rbob");
        long done = createTask(alice, "Mision entregada");
        long open = createTask(alice, "Mision abierta");
        assertEquals(200, main("PATCH", "/api/v1/tasks/" + done + "/complete", null, alice).statusCode());

        JsonNode all = json.readTree(reactive("/tasks", alice).body());
        assertEquals(2, all.size());
        JsonNode pending = json.readTree(reactive("/tasks?status=PENDING", alice).body());
        assertEquals(1, pending.size());
        assertEquals(open, pending.get(0).get("id").asLong());
        assertEquals("HIGH", pending.get(0).get("priority").asString());

        assertEquals("Mision abierta", json.readTree(reactive("/tasks/" + open, alice).body()).get("title").asString());
        assertEquals(0, json.readTree(reactive("/tasks", bob).body()).size());
        assertEquals(404, reactive("/tasks/" + open, bob).statusCode());
        assertEquals(400, reactive("/tasks?status=NO_EXISTE", alice).statusCode());
        assertEquals(400, reactive("/tasks/abc", alice).statusCode());
    }

    @Test
    void summaryCombinesSqlAndWebClient() throws Exception {
        String token = register("rsummary");
        createTask(token, "Mision pendiente");

        JsonNode summary = json.readTree(reactive("/summary", token).body());
        assertEquals(1, summary.get("tasksByStatus").get("PENDING").asInt());
        assertThat(summary.get("pet").get("name").asString()).isNotBlank();
    }

    @Test
    void streamsCommittedEventsToTheirOwner() throws Exception {
        String owner = register("rsse");
        String other = register("rother");
        long task = createTask(owner, "Mision en vivo");

        var events = WebClient.create("http://127.0.0.1:" + reactiveServer.port()).get()
                .uri("/api/v1/reactive/events").header("Authorization", "Bearer " + owner)
                .retrieve().bodyToFlux(new ParameterizedTypeReference<ServerSentEvent<Map<String, Object>>>() { });

        StepVerifier.create(events)
                .assertNext(first -> assertThat(first.comment()).isEqualTo("conectado"))
                .then(() -> {
                    try {
                        createTask(other, "Mision ajena");
                        assertEquals(404, main("PATCH", "/api/v1/tasks/" + task + "/complete", null, other).statusCode());
                        assertEquals(200, main("PATCH", "/api/v1/tasks/" + task + "/complete", null, owner).statusCode());
                    } catch (Exception ex) {
                        throw new IllegalStateException(ex);
                    }
                })
                .recordWith(java.util.ArrayList::new)
                .expectNextCount(2)
                .consumeRecordedWith(received -> assertThat(received).extracting(ServerSentEvent::event)
                        .containsExactlyInAnyOrder("REWARD_GRANTED", "TASK_COMPLETED"))
                .thenCancel()
                .verify(Duration.ofSeconds(10));
    }

    @Test
    void overviewRunsAsynchronouslyForTheAuthenticatedUser() throws Exception {
        String token = register("roverview");
        long task = createTask(token, "Mision del panel");
        main("PATCH", "/api/v1/tasks/" + task + "/complete", null, token);

        var response = main("GET", "/api/v1/dashboard/overview", null, token);
        assertEquals(200, response.statusCode());
        JsonNode overview = json.readTree(response.body());
        assertEquals(1, overview.get("summary").get("completedTasks").asInt());
        assertEquals(1, overview.get("weeklyStats").get("completedTasksThisWeek").asInt());
        assertEquals(20, overview.get("productivity").get("earnedXp").asInt());
        assertThat(overview.get("petMessage").asString()).isNotBlank();

        assertEquals(401, main("GET", "/api/v1/dashboard/overview", null, null).statusCode());
        assertEquals(200, main("GET", "/api/v1/dashboard/productivity", null, token).statusCode());
    }
}
