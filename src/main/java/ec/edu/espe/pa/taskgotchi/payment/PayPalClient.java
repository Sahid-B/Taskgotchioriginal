package ec.edu.espe.pa.taskgotchi.payment;

import ec.edu.espe.pa.taskgotchi.entity.CoinPack;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.BufferingClientHttpRequestFactory;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Cliente de la API REST de PayPal (Orders v2). Con las credenciales de sandbox todo el dinero
 * es de prueba. El Secret solo se usa aquí, en el servidor; el navegador recibe el Client ID.
 */
@Component
public class PayPalClient {

    private static final Logger log = LoggerFactory.getLogger(PayPalClient.class);
    private static final Duration TOKEN_MARGIN = Duration.ofMinutes(1);

    private final RestClient http;
    private final ObjectMapper json;
    private final String clientId;
    private final String clientSecret;
    private final String currency;
    private volatile AccessToken token;

    private record AccessToken(String value, Instant expiresAt) { }

    public PayPalClient(@Value("${taskgotchi.paypal.base-url}") String baseUrl,
                        @Value("${taskgotchi.paypal.client-id:}") String clientId,
                        @Value("${taskgotchi.paypal.client-secret:}") String clientSecret,
                        @Value("${taskgotchi.paypal.currency:USD}") String currency,
                        ObjectMapper json) {
        HttpClient jdk = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(jdk);
        factory.setReadTimeout(Duration.ofSeconds(30));
        // Con búfer se envía Content-Length en vez de un cuerpo por trozos.
        this.http = RestClient.builder().baseUrl(baseUrl).requestFactory(new BufferingClientHttpRequestFactory(factory)).build();
        this.json = json;
        this.clientId = clientId.trim();
        this.clientSecret = clientSecret.trim();
        this.currency = currency;
    }

    public boolean isConfigured() {
        return !clientId.isEmpty() && !clientSecret.isEmpty();
    }

    public String clientId() {
        return clientId;
    }

    public String currency() {
        return currency;
    }

    /** Crea la orden en PayPal y devuelve su ID. "requestId" evita duplicados si la petición se reintenta. */
    public String createOrder(CoinPack pack, String requestId) {
        Map<String, Object> body = Map.of(
                "intent", "CAPTURE",
                "purchase_units", List.of(Map.of(
                        "reference_id", pack.name(),
                        "description", pack.getTaskcoins() + " TaskCoins para Taskgotchi",
                        "amount", Map.of("currency_code", currency, "value", pack.getPrice().toPlainString()))),
                // Producto digital: sin dirección de envío.
                "application_context", Map.of("brand_name", "Taskgotchi", "shipping_preference", "NO_SHIPPING"));
        JsonNode order = send(http.post().uri("/v2/checkout/orders")
                .header("PayPal-Request-Id", requestId)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body));
        return order.path("id").asString();
    }

    public PayPalCapture captureOrder(String orderId, String requestId) {
        return toCapture(send(http.post().uri("/v2/checkout/orders/{id}/capture", orderId)
                .header("PayPal-Request-Id", requestId)
                .contentType(MediaType.APPLICATION_JSON)
                .body("{}")));
    }

    public PayPalCapture getOrder(String orderId) {
        return toCapture(send(http.get().uri("/v2/checkout/orders/{id}", orderId)));
    }

    private static PayPalCapture toCapture(JsonNode order) {
        JsonNode capture = order.path("purchase_units").path(0).path("payments").path("captures").path(0);
        JsonNode amount = capture.path("amount");
        return new PayPalCapture(
                order.path("status").asString(),
                capture.path("id").asString(null),
                capture.path("status").asString(null),
                amount.has("value") ? new BigDecimal(amount.path("value").asString()) : null,
                amount.path("currency_code").asString(null));
    }

    private JsonNode send(RestClient.RequestHeadersSpec<?> request) {
        try {
            String body = request.header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken())
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        throw error(res.getStatusCode().value(), new String(res.getBody().readAllBytes(), StandardCharsets.UTF_8));
                    })
                    .body(String.class);
            return json.readTree(body == null ? "{}" : body);
        } catch (RestClientException ex) {
            throw unreachable(ex);
        }
    }

    private String accessToken() {
        AccessToken current = token;
        if (current != null && Instant.now().isBefore(current.expiresAt())) {
            return current.value();
        }
        synchronized (this) {
            if (token == null || !Instant.now().isBefore(token.expiresAt())) {
                token = requestToken();
            }
            return token.value();
        }
    }

    private AccessToken requestToken() {
        if (!isConfigured()) {
            throw new PayPalException(503, "NOT_CONFIGURED", "PayPal no está configurado en el servidor.");
        }
        LinkedMultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "client_credentials");
        try {
            String body = http.post().uri("/v1/oauth2/token")
                    .headers(headers -> headers.setBasicAuth(clientId, clientSecret))
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        int status = res.getStatusCode().value();
                        log.warn("PayPal rechazó las credenciales (HTTP {})", status);
                        throw new PayPalException(status == 401 ? 401 : status, "AUTHENTICATION_FAILURE",
                                "PayPal rechazó el Client ID o el Secret. Revisa PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET.");
                    })
                    .body(String.class);
            JsonNode node = json.readTree(body);
            Duration ttl = Duration.ofSeconds(node.path("expires_in").asLong(300)).minus(TOKEN_MARGIN);
            return new AccessToken(node.path("access_token").asString(), Instant.now().plus(ttl));
        } catch (RestClientException ex) {
            throw unreachable(ex);
        }
    }

    private PayPalException error(int status, String body) {
        String issue = "UNKNOWN";
        String detail = "";
        try {
            JsonNode node = json.readTree(body);
            issue = node.path("details").path(0).path("issue").asString(node.path("name").asString("UNKNOWN"));
            detail = node.path("details").path(0).path("description").asString(node.path("message").asString(""));
        } catch (RuntimeException ignored) {
            // El cuerpo no era JSON; basta con el código HTTP.
        }
        log.warn("PayPal respondió HTTP {} ({}): {}", status, issue, detail);
        return new PayPalException(status, issue, "PayPal no aceptó la operación (" + issue + ").");
    }

    private static PayPalException unreachable(RestClientException ex) {
        if (ex.getCause() instanceof PayPalException paypal) {
            return paypal;
        }
        log.warn("No se pudo contactar con PayPal: {}", ex.toString());
        return new PayPalException(503, "UNREACHABLE", "No se pudo contactar con PayPal. Revisa tu conexión a internet.");
    }
}
