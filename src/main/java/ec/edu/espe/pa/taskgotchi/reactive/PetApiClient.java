package ec.edu.espe.pa.taskgotchi.reactive;

import ec.edu.espe.pa.taskgotchi.dto.PetResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.time.Duration;

/**
 * Pide el estado de la mascota a la API principal con WebClient (HTTP no bloqueante).
 * Consultarlo requiere aplicar el desgaste por tiempo, lógica que vive en PetService sobre JPA;
 * llamarlo directamente bloquearía el event loop de Netty.
 */
@Component
public class PetApiClient {

    private static final Logger log = LoggerFactory.getLogger(PetApiClient.class);
    private static final Duration TIMEOUT = Duration.ofSeconds(3);

    private final WebClient webClient = WebClient.create();
    private final Environment environment;

    public PetApiClient(Environment environment) {
        this.environment = environment;
    }

    /** Si la API falla o tarda demasiado devuelve vacío: el resumen se entrega igual, sin mascota. */
    public Mono<PetResponse> getPet(String authorization) {
        // Se resuelve en cada llamada porque el puerto real solo se conoce con Tomcat ya iniciado.
        String url = "http://" + environment.getProperty("server.address", "127.0.0.1")
                + ":" + environment.getProperty("local.server.port") + "/api/v1/pet";
        return webClient.get().uri(url)
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .retrieve()
                .bodyToMono(PetResponse.class)
                .timeout(TIMEOUT)
                .onErrorResume(ex -> {
                    log.warn("No se pudo consultar la mascota: {}", ex.toString());
                    return Mono.empty();
                });
    }
}
