package ec.edu.espe.pa.taskgotchi.reactive;

import ec.edu.espe.pa.taskgotchi.dto.ApiError;
import ec.edu.espe.pa.taskgotchi.exception.ResourceNotFoundException;
import ec.edu.espe.pa.taskgotchi.security.JwtService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.server.HandlerFunction;
import org.springframework.web.reactive.function.server.ServerRequest;
import org.springframework.web.reactive.function.server.ServerResponse;
import reactor.core.publisher.Mono;

/**
 * Filtros de la API reactiva. Los de la API principal son filtros de servlet y no pasan por
 * Netty, así que aquí se repiten el bloqueo por JWT, el registro de peticiones y el
 * formato ApiError.
 */
@Component
public class ReactiveFilters {

    static final String USER_ID = "userId";
    private static final String BEARER = "Bearer ";
    private static final Logger log = LoggerFactory.getLogger(ReactiveFilters.class);

    private final JwtService jwtService;

    public ReactiveFilters(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    /** El nombre del hilo en el log (reactor-http-nio-...) muestra el event loop de Netty en acción. */
    Mono<ServerResponse> logRequest(ServerRequest request, HandlerFunction<ServerResponse> next) {
        long start = System.nanoTime();
        return next.handle(request).doOnNext(response -> log.info("{} {} -> {} ({} ms) hilo={}",
                request.method(), request.path(), response.statusCode().value(),
                (System.nanoTime() - start) / 1_000_000, Thread.currentThread().getName()));
    }

    Mono<ServerResponse> handleErrors(ServerRequest request, HandlerFunction<ServerResponse> next) {
        return Mono.defer(() -> next.handle(request))
                .onErrorResume(ResourceNotFoundException.class,
                        ex -> error(request, HttpStatus.NOT_FOUND, ex.getMessage()))
                .onErrorResume(IllegalArgumentException.class,
                        ex -> error(request, HttpStatus.BAD_REQUEST, "Enum inválido o tipo de parámetro incorrecto"))
                .onErrorResume(ex -> {
                    log.error("Error no controlado en {}", request.path(), ex);
                    return error(request, HttpStatus.INTERNAL_SERVER_ERROR,
                            "Ha ocurrido un error interno e inesperado en el servidor");
                });
    }

    Mono<ServerResponse> authenticate(ServerRequest request, HandlerFunction<ServerResponse> next) {
        String header = request.headers().firstHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.regionMatches(true, 0, BEARER, 0, BEARER.length())) {
            return unauthorized(request, "Debes iniciar sesión para acceder a este recurso.");
        }
        try {
            request.attributes().put(USER_ID, jwtService.parse(header.substring(BEARER.length()).trim()).id());
        } catch (JwtException ex) {
            return unauthorized(request, "Token inválido o expirado. Inicia sesión de nuevo.");
        }
        return next.handle(request);
    }

    private static Mono<ServerResponse> unauthorized(ServerRequest request, String message) {
        return ServerResponse.status(HttpStatus.UNAUTHORIZED).header(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
                .bodyValue(apiError(request, HttpStatus.UNAUTHORIZED, message));
    }

    private static Mono<ServerResponse> error(ServerRequest request, HttpStatus status, String message) {
        return ServerResponse.status(status).bodyValue(apiError(request, status, message));
    }

    private static ApiError apiError(ServerRequest request, HttpStatus status, String message) {
        return new ApiError(status.value(), status.getReasonPhrase(), message, request.path());
    }
}
