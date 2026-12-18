package ec.edu.espe.pa.taskgotchi;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertEquals;

/** Tienda completa contra un PayPal falso que responde como la API Orders v2 de sandbox. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "taskgotchi.security.auth-rate-limit.max-attempts=50"})
@ActiveProfiles("h2")
class ShopIntegrationTest {

    static final ObjectMapper JSON = new ObjectMapper();
    static final FakePayPal PAYPAL = new FakePayPal();

    @DynamicPropertySource
    static void paypal(DynamicPropertyRegistry registry) {
        registry.add("taskgotchi.paypal.base-url", PAYPAL::url);
        registry.add("taskgotchi.paypal.client-id", () -> "sandbox-client");
        registry.add("taskgotchi.paypal.client-secret", () -> "sandbox-secret");
    }

    @AfterAll
    static void stop() {
        PAYPAL.server.stop(0);
    }

    @LocalServerPort int port;
    @Autowired ObjectMapper json;
    final HttpClient client = HttpClient.newHttpClient();

    HttpResponse<String> call(String method, String path, Object body, String token) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                .header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
        if (token != null) request.header("Authorization", "Bearer " + token);
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    JsonNode ok(HttpResponse<String> response, int status) {
        assertEquals(status, response.statusCode(), response.body());
        return json.readTree(response.body());
    }

    String register() throws Exception {
        String user = "shop" + System.nanoTime();
        return ok(call("POST", "/auth/register", Map.of("username", user, "email", user + "@espe.edu.ec",
                "password", "Sintetica_2026"), null), 201).get("token").asString();
    }

    /** Compra un paquete de principio a fin: crea la orden, el comprador la aprueba en PayPal y se cobra. */
    JsonNode buyPack(String token, String packId) throws Exception {
        String orderId = ok(call("POST", "/shop/payments", Map.of("packId", packId), token), 201).get("orderId").asString();
        return ok(call("POST", "/shop/payments/" + orderId + "/capture", null, token), 200);
    }

    @Test
    void showsCatalogWithoutExposingTheSecret() throws Exception {
        var response = call("GET", "/shop", null, register());
        JsonNode shop = ok(response, 200);
        assertEquals(0, shop.get("taskcoins").asInt());
        assertEquals("sandbox-client", shop.get("paypalClientId").asString());
        assertEquals(4, shop.get("packs").size());
        assertEquals(1.0, shop.get("packs").get(0).get("price").asDouble());
        assertEquals(1600, shop.get("packs").get(3).get("taskcoins").asInt());
        assertEquals(5, shop.get("items").size());
        assertThat(response.body()).doesNotContain("sandbox-secret");
        assertEquals(401, call("GET", "/shop", null, null).statusCode());
    }

    @Test
    void creditsTaskcoinsOnceUsingTheServerPrice() throws Exception {
        String token = register();
        String orderId = ok(call("POST", "/shop/payments", Map.of("packId", "PACK_400"), token), 201).get("orderId").asString();
        assertEquals("5.00", PAYPAL.orders.get(orderId).path("purchase_units").get(0).path("amount").path("value").asString());

        // Otro usuario no puede cobrar la orden ajena.
        assertEquals(404, call("POST", "/shop/payments/" + orderId + "/capture", null, register()).statusCode());

        JsonNode first = ok(call("POST", "/shop/payments/" + orderId + "/capture", null, token), 200);
        assertEquals(400, first.get("credited").asInt());
        assertEquals(400, first.get("taskcoins").asInt());

        JsonNode again = ok(call("POST", "/shop/payments/" + orderId + "/capture", null, token), 200);
        assertEquals(0, again.get("credited").asInt());
        assertEquals(400, again.get("taskcoins").asInt());
        assertEquals(1, PAYPAL.captures.get());

        assertEquals(400, ok(call("GET", "/users/me", null, token), 200).get("taskcoins").asInt());
        assertEquals(404, call("POST", "/shop/payments", Map.of("packId", "PACK_GRATIS"), token).statusCode());
    }

    @Test
    void doesNotCreditWhenPayPalChargedADifferentAmount() throws Exception {
        String token = register();
        String orderId = ok(call("POST", "/shop/payments", Map.of("packId", "PACK_80"), token), 201).get("orderId").asString();
        PAYPAL.chargeInstead.put(orderId, "0.01");

        assertEquals(422, call("POST", "/shop/payments/" + orderId + "/capture", null, token).statusCode());
        assertEquals(0, ok(call("GET", "/shop", null, token), 200).get("taskcoins").asInt());
        assertEquals(422, call("POST", "/shop/payments/" + orderId + "/capture", null, token).statusCode());
    }

    @Test
    void declinedCardReturns422SoTheBuyerCanRetry() throws Exception {
        String token = register();
        String orderId = ok(call("POST", "/shop/payments", Map.of("packId", "PACK_80"), token), 201).get("orderId").asString();
        PAYPAL.decline.add(orderId);

        var declined = call("POST", "/shop/payments/" + orderId + "/capture", null, token);
        assertEquals(422, declined.statusCode());
        assertThat(declined.body()).contains("INSTRUMENT_DECLINED");

        PAYPAL.decline.remove(orderId);
        assertEquals(80, ok(call("POST", "/shop/payments/" + orderId + "/capture", null, token), 200).get("taskcoins").asInt());
    }

    @Test
    void buysAndEquipsOneItemPerSlot() throws Exception {
        String token = register();
        var poor = call("POST", "/shop/items/DINO_COSTUME/purchase", null, token);
        assertEquals(422, poor.statusCode());
        assertThat(poor.body()).contains("No tienes suficientes TaskCoins");

        buyPack(token, "PACK_800");
        JsonNode shop = ok(call("POST", "/shop/items/STAR_SHIRT/purchase", null, token), 200);
        assertEquals(720, shop.get("taskcoins").asInt());
        ok(call("POST", "/shop/items/EXPLORER_JACKET/purchase", null, token), 200);
        assertEquals(422, call("POST", "/shop/items/STAR_SHIRT/purchase", null, token).statusCode());
        assertEquals(422, call("PUT", "/shop/items/DENIM_PANTS/equip", null, token).statusCode());
        assertEquals(404, call("POST", "/shop/items/NO_EXISTE/purchase", null, token).statusCode());

        ok(call("PUT", "/shop/items/STAR_SHIRT/equip", null, token), 200);
        shop = ok(call("PUT", "/shop/items/EXPLORER_JACKET/equip", null, token), 200);
        assertThat(equipped(shop)).containsExactly("EXPLORER_JACKET");
        assertEquals(570, shop.get("taskcoins").asInt());

        JsonNode me = ok(call("GET", "/users/me", null, token), 200);
        assertEquals("EXPLORER_JACKET", me.get("equippedItems").get(0).asString());

        // El disfraz se pone encima; ponerse otra prenda lo quita para que se vea.
        ok(call("POST", "/shop/items/DINO_COSTUME/purchase", null, token), 200);
        ok(call("POST", "/shop/items/ADVENTURE_CAP/purchase", null, token), 200);
        ok(call("PUT", "/shop/items/DINO_COSTUME/equip", null, token), 200);
        assertThat(equipped(ok(call("GET", "/shop", null, token), 200))).containsExactlyInAnyOrder("EXPLORER_JACKET", "DINO_COSTUME");
        shop = ok(call("PUT", "/shop/items/STAR_SHIRT/equip", null, token), 200);
        assertThat(equipped(shop)).containsExactly("STAR_SHIRT");
        assertEquals(50, shop.get("taskcoins").asInt());

        shop = ok(call("DELETE", "/shop/items/STAR_SHIRT/equip", null, token), 200);
        assertThat(equipped(shop)).isEmpty();
    }

    @Test
    void concurrentPurchasesNeverOverspend() throws Exception {
        String token = register();
        buyPack(token, "PACK_80");
        // Dos compras a la vez con 80 monedas: solo puede salir una camiseta de 80.
        var a = client.sendAsync(post("/shop/items/STAR_SHIRT/purchase", token), HttpResponse.BodyHandlers.ofString());
        var b = client.sendAsync(post("/shop/items/STAR_SHIRT/purchase", token), HttpResponse.BodyHandlers.ofString());
        int ok = (a.get().statusCode() == 200 ? 1 : 0) + (b.get().statusCode() == 200 ? 1 : 0);
        assertEquals(1, ok);
        assertEquals(0, ok(call("GET", "/shop", null, token), 200).get("taskcoins").asInt());
    }

    HttpRequest post(String path, String token) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                .header("Authorization", "Bearer " + token).POST(HttpRequest.BodyPublishers.noBody()).build();
    }

    static java.util.List<String> equipped(JsonNode shop) {
        java.util.List<String> ids = new java.util.ArrayList<>();
        shop.get("items").forEach(item -> { if (item.get("equipped").asBoolean()) ids.add(item.get("id").asString()); });
        return ids;
    }

    /** Imita los tres endpoints de PayPal que usa la tienda. */
    static final class FakePayPal {
        final HttpServer server;
        final Map<String, JsonNode> orders = new ConcurrentHashMap<>();
        final Map<String, String> chargeInstead = new ConcurrentHashMap<>();
        final java.util.Set<String> decline = ConcurrentHashMap.newKeySet();
        final java.util.Set<String> captured = ConcurrentHashMap.newKeySet();
        final AtomicInteger captures = new AtomicInteger();
        final AtomicInteger ids = new AtomicInteger();

        FakePayPal() {
            try {
                server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
            server.createContext("/", this::handle);
            server.start();
        }

        String url() {
            return "http://127.0.0.1:" + server.getAddress().getPort();
        }

        void handle(HttpExchange ex) throws IOException {
            String path = ex.getRequestURI().getPath();
            String auth = ex.getRequestHeaders().getFirst("Authorization");
            String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            if (path.equals("/v1/oauth2/token")) {
                boolean valid = auth != null && auth.startsWith("Basic ") && body.contains("grant_type=client_credentials");
                reply(ex, valid ? 200 : 401, valid ? "{\"access_token\":\"fake-token\",\"expires_in\":32400}" : "{}");
                return;
            }
            if (!"Bearer fake-token".equals(auth)) {
                reply(ex, 401, "{\"name\":\"AUTHENTICATION_FAILURE\"}");
                return;
            }
            if (path.equals("/v2/checkout/orders")) {
                String id = "ORDER-" + ids.incrementAndGet();
                orders.put(id, JSON.readTree(body));
                reply(ex, 201, "{\"id\":\"" + id + "\",\"status\":\"CREATED\"}");
            } else if (path.endsWith("/capture")) {
                String id = path.split("/")[4];
                if (decline.contains(id)) {
                    reply(ex, 422, "{\"name\":\"UNPROCESSABLE_ENTITY\",\"details\":[{\"issue\":\"INSTRUMENT_DECLINED\"}]}");
                } else if (!captured.add(id)) {
                    reply(ex, 422, "{\"name\":\"UNPROCESSABLE_ENTITY\",\"details\":[{\"issue\":\"ORDER_ALREADY_CAPTURED\"}]}");
                } else {
                    captures.incrementAndGet();
                    reply(ex, 201, completed(id));
                }
            } else {
                reply(ex, 200, completed(path.substring(path.lastIndexOf('/') + 1)));
            }
        }

        String completed(String id) {
            JsonNode amount = orders.get(id).path("purchase_units").get(0).path("amount");
            String value = chargeInstead.getOrDefault(id, amount.path("value").asString());
            return """
                    {"id":"%s","status":"COMPLETED","purchase_units":[{"payments":{"captures":[
                      {"id":"CAP-%s","status":"COMPLETED","amount":{"currency_code":"%s","value":"%s"}}]}}]}
                    """.formatted(id, id, amount.path("currency_code").asString(), value);
        }

        static void reply(HttpExchange ex, int status, String body) throws IOException {
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(status, bytes.length);
            ex.getResponseBody().write(bytes);
            ex.close();
        }
    }
}
