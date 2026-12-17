package ec.edu.espe.pa.taskgotchi.reactive;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.SmartLifecycle;
import org.springframework.http.server.reactive.ReactorHttpHandlerAdapter;
import org.springframework.stereotype.Component;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsWebFilter;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;
import org.springframework.web.reactive.function.server.HandlerStrategies;
import org.springframework.web.reactive.function.server.RouterFunction;
import org.springframework.web.reactive.function.server.RouterFunctions;
import org.springframework.web.reactive.function.server.ServerResponse;
import reactor.netty.DisposableServer;
import reactor.netty.http.server.HttpServer;

import java.util.List;

/**
 * Servidor Netty de la API reactiva, en su propio puerto y dentro de la misma aplicación.
 * <p>
 * La API principal usa Spring MVC sobre Tomcat (un hilo por petición, adecuado para JPA, que
 * es bloqueante) y una aplicación Spring Boot solo arranca uno de los dos modelos. Con un
 * segundo servidor, WebFlux corre sobre su event loop real: pocos hilos atienden muchas
 * conexiones abiertas, justo lo que necesitan los eventos en vivo.
 */
@Component
public class ReactiveServer implements SmartLifecycle {

    private static final Logger log = LoggerFactory.getLogger(ReactiveServer.class);

    private final RouterFunction<ServerResponse> routes;
    private final String host;
    private final int configuredPort;
    private final List<String> allowedOrigins;
    private volatile DisposableServer server;

    public ReactiveServer(RouterFunction<ServerResponse> routes,
                          @Value("${server.address:127.0.0.1}") String host,
                          @Value("${taskgotchi.reactive.port:8081}") int configuredPort,
                          @Value("${taskgotchi.cors.allowed-origins}") List<String> allowedOrigins) {
        this.routes = routes;
        this.host = host;
        this.configuredPort = configuredPort;
        this.allowedOrigins = allowedOrigins;
    }

    @Override
    public void start() {
        HandlerStrategies strategies = HandlerStrategies.builder().webFilter(corsFilter()).build();
        server = HttpServer.create().host(host).port(configuredPort)
                .handle(new ReactorHttpHandlerAdapter(RouterFunctions.toHttpHandler(routes, strategies)))
                .bindNow();
        log.info("API reactiva (WebFlux + Netty) en http://{}:{}/api/v1/reactive", host, server.port());
    }

    @Override
    public void stop() {
        server.disposeNow();
        server = null;
    }

    @Override
    public boolean isRunning() {
        return server != null;
    }

    /** Puerto real: difiere del configurado cuando este es 0 (pruebas). */
    public int port() {
        return server.port();
    }

    private CorsWebFilter corsFilter() {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(allowedOrigins);
        cors.setAllowedMethods(List.of("GET", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/v1/reactive/**", cors);
        return new CorsWebFilter(source);
    }
}
