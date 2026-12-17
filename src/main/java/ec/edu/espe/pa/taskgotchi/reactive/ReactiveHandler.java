package ec.edu.espe.pa.taskgotchi.reactive;

import ec.edu.espe.pa.taskgotchi.dto.TaskItemResponse;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;
import ec.edu.espe.pa.taskgotchi.service.ReactiveTaskService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.server.ServerRequest;
import org.springframework.web.reactive.function.server.ServerResponse;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import static org.springframework.http.MediaType.TEXT_EVENT_STREAM;

/** Equivalente reactivo de un controlador: ningún método bloquea el hilo del event loop. */
@Component
public class ReactiveHandler {

    private static final Logger log = LoggerFactory.getLogger(ReactiveHandler.class);

    private static final Duration HEARTBEAT = Duration.ofSeconds(15);

    private final ReactiveTaskService taskService;
    private final LiveEventBus bus;

    public ReactiveHandler(ReactiveTaskService taskService, LiveEventBus bus) {
        this.taskService = taskService;
        this.bus = bus;
    }

    Mono<ServerResponse> tasks(ServerRequest request) {
        return ServerResponse.ok().body(
                taskService.getTasks(userId(request), request.queryParam("status").map(TaskStatus::valueOf)),
                TaskItemResponse.class);
    }

    Mono<ServerResponse> task(ServerRequest request) {
        return taskService.getTask(userId(request), Long.valueOf(request.pathVariable("id")))
                .flatMap(task -> ServerResponse.ok().bodyValue(task));
    }

    Mono<ServerResponse> summary(ServerRequest request) {
        return taskService.getSummary(userId(request), request.headers().firstHeader(HttpHeaders.AUTHORIZATION))
                .flatMap(summary -> ServerResponse.ok().bodyValue(summary));
    }

    /** Server-Sent Events: la conexión queda abierta y cada evento se envía en cuanto ocurre. */
    Mono<ServerResponse> events(ServerRequest request) {
        Long owner = userId(request);
        String streamId = UUID.randomUUID().toString();
        Flux<ServerSentEvent<LiveEvent>> live = bus.eventsOf(userId(request))
                .map(event -> ServerSentEvent.builder(event).event(event.type()).build());
        // Comentarios periódicos para que proxies y navegador no cierren la conexión inactiva.
        Flux<ServerSentEvent<LiveEvent>> heartbeat = Flux.interval(Duration.ZERO, HEARTBEAT)
                .onBackpressureDrop()
                .map(tick -> ServerSentEvent.<LiveEvent>builder().comment("conectado").build());
        return ServerResponse.ok().contentType(TEXT_EVENT_STREAM)
                .body(BodyInserters.fromServerSentEvents(Flux.merge(live, heartbeat)
                        .doOnSubscribe(subscription -> log.debug("SSE_OPEN stream={} userId={}", streamId, owner))
                        .doFinally(signal -> log.debug("SSE_CLOSE stream={} userId={} signal={}", streamId, owner, signal))));
    }

    private static Long userId(ServerRequest request) {
        return (Long) request.attribute(ReactiveFilters.USER_ID).orElseThrow();
    }
}
