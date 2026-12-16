package ec.edu.espe.pa.taskgotchi.reactive;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.reactive.function.server.RouterFunction;
import org.springframework.web.reactive.function.server.ServerResponse;

import static org.springframework.web.reactive.function.server.RouterFunctions.route;

/** Rutas de la API reactiva (Spring WebFlux, estilo funcional). */
@Configuration
public class ReactiveRoutes {

    @Bean
    public RouterFunction<ServerResponse> reactiveApi(ReactiveHandler handler, ReactiveFilters filters) {
        return route()
                .path("/api/v1/reactive", api -> api
                        .GET("/tasks", handler::tasks)
                        .GET("/tasks/{id}", handler::task)
                        .GET("/summary", handler::summary)
                        .GET("/events", handler::events))
                .filter(filters::logRequest)
                .filter(filters::handleErrors)
                .filter(filters::authenticate)
                .build();
    }
}
